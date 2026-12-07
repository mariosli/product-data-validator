import { sha256, politeDelay } from "./helpers.js";

console.log(sha256("hello"));
console.log(sha256("hello") === sha256("hello"), sha256("hello") === sha256("hello "));

const start = Date.now();
await politeDelay();
console.log("waited ms:", Date.now() - start);