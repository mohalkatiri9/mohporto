import posts from './posts.json' with { type: 'json' }

const hub = '/id/insights/'
const origin = 'https://mohalkatiri.my.id'
const path = p => hub + p.slug + '/'
const template = 'google-maps-atau-website'
const maps = p => p.city === 'bogor'
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')

function article(html,p) {
  const date = new Date(p.date).toLocaleDateString('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'})
  const service = '/id/jasa-seo/' + (p.city ? p.city+'/' : '')
  const name = 'Jasa SEO' + (p.city ? ' '+p.city[0].toUpperCase()+p.city.slice(1) : '')
  const paragraphs = p.lines.map(line=>{
    const tag = line.startsWith('## ') ? 'h2' : 'p'
    return '<'+tag+'>'+esc(line.replace(/^## /,''))+'</'+tag+'>'
  }).join('\n')
  html = html.replaceAll(template,p.slug)
    .replaceAll('2026-12-25',p.date).replaceAll('25 Desember 2026',date)
    .replaceAll('Google Maps atau Website untuk UMKM? Mana yang Lebih Dulu?',p.title)
    .replaceAll('Google Maps atau website dulu untuk UMKM?',p.title)
    .replaceAll('Pilih langkah pertama dari pertanyaan pelanggan. Bandingkan contoh bengkel, jasa panggilan, dan toko online, lalu ukur berapa pertanyaan yang jadi pesanan.',p.desc)
    .replace(/(<span class="credit">.*?<\/span>)[\s\S]*?(?=<div class="article-contact">)/,'$1\n'+paragraphs+'\n')
    .replace(/<nav class="read-next".*?<\/nav>/,'<nav class="read-next" aria-label="Baca juga"><a href="'+hub+p.related+'/">'+p.label+' →</a><a data-guide-service="seo_'+(p.city||'utama')+'" href="'+service+'">'+name+' →</a></nav>')
    .replace(/(wa\.me\/62881080120622\?text=)[^"]+/g,(_,prefix)=>prefix+encodeURIComponent('Halo Mohammad, saya ingin meminta audit SEO setelah membaca panduan ini. '+origin+path(p)))
    .replace('Pelanggan sering batal setelah tahu biaya perjalanan.', 'Ceritakan kendala yang Anda temui.')
  if (!maps(p)) html=html.replace(' data-accepts-maps','').replace('Kirim tautan Google Maps atau website Anda. Satu tautan saja cukup.', 'Kirim tautan website dan ceritakan apa yang ingin Anda perbaiki.')
  // Scheduled articles must not inherit sources or topics from the template.
  return html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)<\/script>/,(_,start,json)=>{
    const data = JSON.parse(json)
    const post = data['@graph'].find(node=>node['@type']==='Article')
    post.about = {'@type':'Thing',name:p.topic}
    delete post.citation
    delete post.mentions
    return start+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>'
  })
}

function directory(html,live) {
  for(const p of live) {
    const card='<a href="'+path(p)+'">'+p.title+'<span>'+p.desc+'</span></a>'
    const i=html.indexOf('<div class="guide-grid">',html.indexOf('id="'+p.group+'"'))+'<div class="guide-grid">'.length
    html=html.slice(0,i)+'\n'+card+html.slice(i)
  }
  return html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)<\/script>/,(_,start,json)=>{
    const data=JSON.parse(json)
    const list=data['@graph'].find(x=>x['@type']==='CollectionPage').mainEntity
    const items=list.itemListElement
    for(const p of live) items.push({'@type':'ListItem',name:p.title,url:origin+path(p)})
    items.sort((a,b)=>html.indexOf('href="'+new URL(a.url).pathname+'"')-html.indexOf('href="'+new URL(b.url).pathname+'"'))
    items.forEach((item,i)=>item.position=i+1)
    list.numberOfItems=items.length
    return start+JSON.stringify(data)+'</script>'
  }).replace(/\b(\d+) Panduan SEO/g,(_,count)=>(Number(count)+live.length)+' Panduan SEO')
}

export async function serve(req,env,now) {
  const url=new URL(req.url), key=url.pathname
  const asset=route=>env.ASSETS.fetch(new URL(route,url).href)
  const live=posts.filter(p=>now>=Date.parse(p.date+'T09:00:00+07:00'))
  const post=live.find(p=>path(p)===key || path(p)===key+'/')
  const xml=key==='/sitemap.xml'
  if(!post && key!==hub && !xml) return env.ASSETS.fetch(req)
  if(!['GET','HEAD'].includes(req.method)) return new Response(null,{status:405})
  if(post && !key.endsWith('/')) return Response.redirect(url.origin+key+'/'+url.search,301)
  const source=await asset(post?hub+template+'/':key)
  if(!source.ok) return source
  let body=await source.text()
  if(post) body=article(body,post)
  else if(live.length && xml){
    const entries=live.map(p=>'<url><loc>'+origin+path(p)+'</loc><lastmod>'+p.date+'</lastmod></url>').join('\n')
    const hubEntry='<loc>'+origin+hub+'</loc><lastmod>'
    body=body.replace('</urlset>',entries+'\n</urlset>').replace(
      /<loc>[^<]+<\/loc><lastmod>\d{4}-\d{2}-\d{2}/g,
      entry=>entry.startsWith(hubEntry) && entry.slice(-10)<live.at(-1).date ? hubEntry+live.at(-1).date : entry
    )
  } else if(live.length) body=directory(body,live)
  return new Response(req.method==='HEAD'?null:body,{headers:{'Content-Type':(xml?'application/xml':'text/html')+'; charset=utf-8','Cache-Control':'no-cache'}})
}
export default {fetch(req,env){return serve(req,env,Date.now())}}
