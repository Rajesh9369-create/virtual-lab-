// Static preview server for the kit: serves one directory's index.html on 0.0.0.0 with no caching.
// Usage: node tests/kit/static-server.mjs <dir> <port>
import { startStaticServer } from "./kit.mjs";
const [dir = "/tmp/preview-final", port = "4173"] = process.argv.slice(2);
await startStaticServer(dir, Number(port));
console.log(`listening ${port} from ${dir}`);
