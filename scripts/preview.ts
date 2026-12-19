import { readFileSync, writeFileSync } from "node:fs";
const root = "static/counterpath-ui/preview/";
const read = (p: string) => readFileSync(root + p, "utf8");
const html = read("index.html")
  .replace(
    /<link rel="stylesheet"[^>]+href="([^"]+)">/,
    (_, p) => "<style>" + read(p) + "</style>",
  )
  .replace(
    /<script type="module"[^>]+src="([^"]+)"><\/script>/,
    (_, p) =>
      '<script type="module">' +
      read(p).replaceAll("</script", "<\\/script") +
      "</script>",
  );
writeFileSync(root + "Counterpath.html", html);
