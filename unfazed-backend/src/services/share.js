function escape(value) {
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
module.exports = (User,published) => async (req,res)=>{
  const slug = req.params.slug
  if (!/^[a-z0-9-]{1,120}$/i.test(slug)) return res.sendStatus(404)
  const user = await User.findOne({...published,slug,...(req.scope ? {space:req.scope} : {})}).select('name bio').lean()
  if (!user) return res.sendStatus(404)
  const origin = escape(process.env.FRONTEND_URL)
  const title = escape(user.name)+' · Unfazed'
  const description = escape((user.bio || 'View practice and availability').slice(0,180))
  res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${title}</title><meta property="og:title" content="${title}">
<meta property="og:type" content="profile"><meta property="og:description" content="${description}">
<meta property="og:image" content="${origin}/images/hero.png"><meta property="og:url" content="${origin}/api/share/${slug}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${origin}/${slug}"></head>
<body><a href="${origin}/${slug}">View ${title}</a></body></html>`)
}
