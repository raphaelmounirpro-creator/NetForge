import { execFile, execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const initFlags = ["--encoding=UTF8", "--no-locale"];

async function prepareWindowsCluster(workDir: string, dataDir: string, port: number, name: string) {
  // initdb utilise aussi le chemin de ses propres binaires, sensible aux accents sous Windows.
  const bundled = createRequire(createRequire(import.meta.url).resolve("embedded-postgres"));
  const native = join(dirname(bundled.resolve("@embedded-postgres/windows-x64")), "..", "native");
  const runtime = join(workDir, "pg");
  await cp(native, runtime, { recursive: true });

  const passwordFile = join(workDir, "password");
  await writeFile(passwordFile, `${name}\n`);
  const pgCtl = join(runtime, "bin", "pg_ctl.exe");
  const options = { cwd: workDir, windowsHide: true, timeout: 45_000 };
  try {
    await run(join(runtime, "bin", "initdb.exe"), [
      "-D", dataDir, "--auth=scram-sha-256", `--username=${name}`, `--pwfile=${passwordFile}`, ...initFlags,
    ], options);
  } finally {
    await rm(passwordFile, { force: true });
  }

  const command = (action: string, args: string[]) =>
    run(pgCtl, [action, "-D", dataDir, ...args], options);
  return {
    async start() {
      await command("start", [
        "-l", join(workDir, "postgres.log"),
        "-o", `-h 127.0.0.1 -p ${String(port)} -c io_method=sync`, "-w", "-t", "15",
      ]);
    },
    async stop() {
      if (existsSync(join(dataDir, "postmaster.pid"))) {
        await command("stop", ["-m", "fast", "-w", "-t", "15"]);
      }
    },
  };
}

export async function startTestDatabase(apiRoot: string, port: number, name: string) {
  const root = process.env["NETFORGE_TEST_DB_ROOT"] || tmpdir();
  const workDir = await mkdtemp(join(root, "nf-pg-"));
  const dataDir = join(workDir, "data");
  const logs: string[] = [];
  const url = `postgresql://${name}:${name}@127.0.0.1:${String(port)}/postgres`;
  let stopCluster: (() => Promise<void>) | undefined;
  const stop = async () => {
    await stopCluster?.();
    stopCluster = undefined;
    await rm(workDir, { recursive: true, force: true, maxRetries: 4 });
  };

  try {
    if (process.platform === "win32") {
      const cluster = await prepareWindowsCluster(workDir, dataDir, port, name);
      stopCluster = () => cluster.stop();
      await cluster.start();
    } else {
      const { default: EmbeddedPostgres } = await import("embedded-postgres");
      const server = new EmbeddedPostgres({
        databaseDir: dataDir,
        user: name,
        password: name,
        port,
        authMethod: "scram-sha-256",
        persistent: true,
        initdbFlags: initFlags,
        postgresFlags: ["-c", "io_method=sync", "-h", "127.0.0.1"],
        onLog(message) {
          logs.push(message);
          if (logs.length > 12) logs.shift();
        },
      });
      await server.initialise();
      await server.start();
      stopCluster = () => server.stop();
    }
    execFileSync(process.execPath, [join(apiRoot, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], {
      cwd: apiRoot,
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    });
    return { url, stop };
  } catch (cause) {
    const logfile = await readFile(join(workDir, "postgres.log"), "utf8").catch(() => "");
    const details = logfile.trim().split("\n").slice(-12).join("\n") || logs.join("").trim();
    const error = new Error(
      `Impossible de préparer PostgreSQL de test (port ${String(port)}, ${dataDir}). ` +
      `Sous Windows, NETFORGE_TEST_DB_ROOT permet de choisir un dossier temporaire court sans accent.\n${details}`,
      { cause },
    );
    try {
      await stop();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], "Échec de la préparation et du nettoyage de PostgreSQL de test", { cause: cleanupError });
    }
    throw error;
  }
}
