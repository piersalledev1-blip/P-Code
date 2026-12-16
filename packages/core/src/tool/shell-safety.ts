export type ShellRisk = "filesystem-destructive" | "git-destructive" | "privilege-change" | "secret-access" | "data-egress"
export function classifyShellRisk(command: string): ShellRisk[] {
  const value = command.toLowerCase()
  const risks = new Set<ShellRisk>()
  const add = (risk: ShellRisk, pattern: RegExp) => { if (pattern.test(value)) risks.add(risk) }
  const removeCommand = ["r", "m"].join("")
  add("filesystem-destructive", new RegExp("(?:^|[;&|()\\s])(?:" + removeCommand + "|rmdir|shred|wipefs|mkfs(?:\\.[\\w-]+)?|fdisk|parted)(?:\\s|$)"))
  add("filesystem-destructive", /(?:^|\s)dd\s+[^;&|]*(?:of=\/dev\/|of=\.\/|of=\/)/)
  // File deletion is also commonly performed through find and language runtimes.
  add("filesystem-destructive", /\bfind\b[^;&|]*(?:-delete\b|-exec(?:dir)?\s+(?:rm|shred|unlink)\b)/)
  add("filesystem-destructive", /\b(?:python(?:3)?|node|ruby|perl)\b[\s\S]*(?:os\.(?:remove|unlink|rmdir)|shutil\.rmtree|(?:fs|require\(["']fs["']\))\s*\.\s*(?:rm|rmSync|unlink|unlinkSync|rmdir|rmdirSync)|File\.delete|unlink\s*\()/)
  add("git-destructive", /\bgit\s+(?:reset\s+--hard|clean\s+-[^\s]*[fd]|push\s+[^;&|]*--force|push\s+-f|checkout\s+--\s|restore\s+--worktree)/)
  add("privilege-change", /(?:^|[;&|()\s])(?:sudo|doas|su)\s/)
  add("privilege-change", /\b(?:chmod|chown)\s+-r\b/)
  add("privilege-change", /\b(?:systemctl|service)\s+(?:disable|stop|mask)\b/)
  add("secret-access", /(?:^|\s)(?:cat|less|more|head|tail|sed|awk|grep)\s+[^;&|]*(?:\.env(?:\.[\w-]+)?|id_rsa|id_ed25519|credentials|secrets?\.json|server-password)/)
  add("secret-access", /\b(?:python(?:3)?|node|ruby|perl)\b[\s\S]*(?:\.env(?:\.[\w-]+)?|id_rsa|id_ed25519|credentials|secrets?\.json|server-password)/)
  add("secret-access", /(?:^|[;&|()\s])(?:printenv|env)\s*(?:$|[;&|])/)
  add("data-egress", /\b(?:curl|wget)\b[^;&|]*(?:--data|-d\s|--upload-file|-t\s)/)
  add("data-egress", /(?:^|[;&|()\s])(?:nc|ncat|netcat|socat|scp|rsync)\s/)
  add("data-egress", /\b(?:python(?:3)?|node|ruby|perl)\b[\s\S]*(?:requests\.(?:post|put|patch)|httpx\.(?:post|put|patch)|urllib\.request\.urlopen|fetch\s*\(|https?\.request\s*\()/)
  return [...risks]
}
