import assert from "node:assert/strict";
const host = process.argv[2] || "http://localhost:3000";
const policy = {
  bridgeSite: "siteA",
  bridgeW3W2: true,
  widenW2Exit: true,
  youthCounselingCr: 12,
  opexRatio: 0.125,
  floodDrainCr: 14,
  extraCapexCr: 18,
  taxComplianceBoost: 0.12,
  popGrowth: 0.018,
  capGrantShare: 0.5,
};
const post = async (body) =>
  fetch(host + "/api/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
for (const route of ["/", "/world"])
  assert.equal((await fetch(host + route)).status, 200);
assert.equal((await post({})).status, 400);
for (const workflow of [
  "auto_recommend",
  "diagnose_pain_point",
  "stress_test_proposal",
]) {
  const payload = { policy, workflow, activeYear: 6 };
  const a = await (await post(payload)).json();
  console.log(
    workflow,
    a.source,
    a.memo?.verdict,
    a.facts?.["scenario.y10GdpCr"],
  );
  assert.equal(a.memo?.verdict, "APPROVE_OPTIMAL");
  assert.equal(a.facts["scenario.y10GdpCr"], "₹13,141.1 Cr");
  assert(!JSON.stringify(a.memo).includes("{{"));
  assert(!a.ragChunks.some((c) => c.id === "fc16-wastewater-special"));
  assert.equal((await (await post(payload)).json()).source, "cache");
  const rejected = await (
    await post({ ...payload, policy: { ...policy, bridgeSite: "siteB" } })
  ).json();
  assert.equal(rejected.memo.verdict, "REJECT_MISALLOCATION");
}
