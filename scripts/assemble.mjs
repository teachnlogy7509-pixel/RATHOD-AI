import fs from 'node:fs'
const page=fs.readFileSync('src/index.html','utf8')
const service=fs.readFileSync('src/service.js','utf8')
new Function(page.split('<script>')[1].split('</script>')[0])
fs.writeFileSync('worker/index.js','const html='+JSON.stringify(page)+';\n'+service)
