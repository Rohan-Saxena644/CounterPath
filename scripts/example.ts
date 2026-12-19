import { procurement } from "../src/core/scenarios.ts";
import { verify } from "../src/core/search.ts";
console.log(JSON.stringify(verify(procurement()), null, 2));
