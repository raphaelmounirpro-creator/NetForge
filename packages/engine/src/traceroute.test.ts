import { describe, expect, it } from "vitest";
import { tracerouteScenario } from "./scenarios.js";
import { settle, start } from "./test-support/helpers.js";
import { tracerouteOutcome } from "./views.js";

function run(options = {}, maxHops = 20) {
  const sim = start(tracerouteScenario(options));
  const queued = sim.enqueue({ type: "traceroute", deviceId: "pc1", destination: "10.0.3.10", maxHops });
  expect(queued.ok).toBe(true);
  const trace = settle(sim);
  const route = sim.snapshot().pings.find((view) => view.mode === "traceroute");
  if (!route) throw new Error("Traceroute absent");
  return { route, trace };
}

describe("traceroute IPv4 simulé", () => {
  it("arrête les sondes quand la destination confirme le trajet", () => {
    const { route, trace } = run();
    expect(tracerouteOutcome(route)).toBe("reached");
    expect(route.attempts.map((attempt) => attempt.from)).toEqual(["10.0.1.1", "10.0.12.2", "10.0.23.2", "10.0.3.10"]);
    expect(trace.filter((entry) => entry.code === "traceroute.probe").map((entry) => entry.params["sequence"])).toEqual([1, 2, 3, 4]);
  });

  it("continue après un routeur silencieux", () => {
    const { route } = run({ silentRouter: true });
    expect(tracerouteOutcome(route)).toBe("reached");
    expect(route.attempts.map((attempt) => attempt.status)).toEqual(["error", "timeout", "error", "reply"]);
  });

  it("distingue un réseau inaccessible d’une limite de sauts", () => {
    const failed = run({ missingRoute: true }).route;
    expect(tracerouteOutcome(failed)).toBe("unreachable");
    expect(failed.attempts.at(-1)).toMatchObject({ sequence: 3, from: "10.0.12.2", errorType: "destination-unreachable" });
    const limited = run({}, 2).route;
    expect(tracerouteOutcome(limited)).toBe("limit");
    expect(limited.attempts).toHaveLength(2);
  });
});
