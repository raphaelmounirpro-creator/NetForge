import { describe, expect, it } from "vitest";
import { convertInteger, ipv4Block, ipv6Block, opticalBudget, planVlsm } from "./networkCalculations";

describe("calculateurs réseau", () => {
  it("calcule un bloc IPv4 et traite /31 et /32 sans diffusion", () => {
    expect(ipv4Block("192.0.2.79/26")).toMatchObject({
      cidr: "192.0.2.64/26", mask: "255.255.255.192", broadcast: "192.0.2.127",
      first: "192.0.2.65", last: "192.0.2.126", size: 64,
    });
    expect(ipv4Block("192.0.2.3/31")).toMatchObject({ broadcast: null, first: "192.0.2.2", last: "192.0.2.3" });
    expect(ipv4Block("192.0.2.3/32")).toMatchObject({ broadcast: null, first: "192.0.2.3", last: "192.0.2.3" });
    expect(ipv4Block("192.0.2.3/33")).toBeNull();
  });

  it("normalise IPv6 et compte les adresses avec une précision entière", () => {
    expect(ipv6Block("2001:0DB8:0000:0:0:0:0:1234/64")).toEqual({
      address: "2001:db8::1234", cidr: "2001:db8::/64",
      last: "2001:db8::ffff:ffff:ffff:ffff", size: "18446744073709551616",
    });
    expect(ipv6Block("::ffff:192.0.2.1/128")).toMatchObject({ address: "::ffff:c000:201", size: "1" });
    expect(ipv6Block("2001::1::2/64")).toBeNull();
    expect(ipv6Block("2001:db8::/129")).toBeNull();
  });

  it("alloue les blocs VLSM du plus grand au plus petit et détecte un bloc trop petit", () => {
    expect(planVlsm("192.0.2.9/24", "20, 100, 50")).toEqual({
      fits: true,
      blocks: [
        { hosts: 100, cidr: "192.0.2.0/25", capacity: 126 },
        { hosts: 50, cidr: "192.0.2.128/26", capacity: 62 },
        { hosts: 20, cidr: "192.0.2.192/27", capacity: 30 },
      ],
      remaining: 32,
    });
    expect(planVlsm("192.0.2.0/26", "63")).toEqual({ fits: false });
  });

  it("convertit les entiers sans arrondi et applique le budget optique maximal du modèle", () => {
    expect(convertInteger("0x20000000000001")).toMatchObject({ decimal: "9007199254740993" });
    expect(convertInteger("0b102")).toBeNull();
    const result = opticalBudget(5, 4, 6, 32, 28);
    expect(result?.loss).toBeCloseTo(23.3);
    expect(result?.margin).toBeCloseTo(1.7);
  });
});
