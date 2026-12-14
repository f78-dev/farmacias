// Vercel serverless function: GET /api/precos?q=artrozen  ou  /api/precos?p=/p/3609191/tecnifar-artrozen-60-comprimidos
const BASE = 'https://www.kuantokusta.pt';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function nextData(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-PT,pt;q=0.9' } });
  if (!r.ok) throw new Error('KuantoKusta respondeu ' + r.status);
  const html = await r.text();
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('Sem dados na página');
  return JSON.parse(m[1]).props.pageProps.basePage;
}

async function ofertas(path) {
  const page = await nextData(BASE + path);
  const p = page.product || {};
  return {
    nome: p.name || '',
    url: BASE + path,
    ofertas: (p.offers || []).map(o => ({
      loja: o.storeName,
      preco: o.price,
      envio: o.shipping?.minimumPrice ?? null
    })).filter(o => o.loja && o.preco).sort((a, b) => a.preco - b.preco)
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  try {
    const { q, p } = req.query;
    if (p) {
      if (!/^\/p\/\d+\/[\w-]+$/.test(p)) return res.status(400).json({ erro: 'Produto inválido' });
      return res.json({ produto: await ofertas(p) });
    }
    if (!q || q.length < 2) return res.status(400).json({ erro: 'Escreve o nome do medicamento' });
    const page = await nextData(BASE + '/search?q=' + encodeURIComponent(q));
    const produtos = (page.data || []).filter(x => x.url && x.url.startsWith('/p/')).slice(0, 8).map(x => ({
      nome: x.name, desde: x.priceMin, lojas: x.totalOffers, url: x.url
    }));
    const produto = produtos.length ? await ofertas(produtos[0].url) : null;
    res.json({ produtos, produto });
  } catch (e) {
    res.status(502).json({ erro: String(e.message || e) });
  }
};
