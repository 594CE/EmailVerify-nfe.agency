import pMap from "p-map";

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

const rows = Array.from({ length: 20 }, (_, i) => ({ email: `test${i}@example.com` }));

async function verifyMock(email: string) {
  await delay(50); // simulate network request
  return { status: "valid", score: 100 };
}

async function runSerial() {
  const start = Date.now();
  const results = [];
  for (const row of rows) {
    const email = row.email;
    try {
      const result = await verifyMock(email);
      results.push({ ...row, ...result });
    } catch (e) {
      results.push({ ...row, status: "error", score: 0 });
    }
  }
  const end = Date.now();
  return end - start;
}

async function runConcurrent() {
  const start = Date.now();
  const results = await pMap(rows, async (row) => {
    const email = row.email;
    try {
      const result = await verifyMock(email);
      return { ...row, ...result };
    } catch (e) {
      return { ...row, status: "error", score: 0 };
    }
  }, { concurrency: 10 });
  const end = Date.now();
  return end - start;
}

async function main() {
  console.log("Running serial benchmark...");
  const serialTime = await runSerial();
  console.log(`Serial time: ${serialTime} ms`);

  console.log("Running concurrent benchmark...");
  const concurrentTime = await runConcurrent();
  console.log(`Concurrent time: ${concurrentTime} ms`);

  console.log(`Speedup: ${(serialTime / concurrentTime).toFixed(2)}x`);
}

main().catch(console.error);
