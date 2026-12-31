import { addRecord, parseRecord } from "./explorer";

self.onmessage = ({ data }) => {
  const index = {};
  let skipped = 0;
  for (const record of data) {
    const moves = parseRecord(record);
    if (moves) addRecord(index, moves, record.result);
    else skipped++;
  }
  self.postMessage({ index, skipped });
};
