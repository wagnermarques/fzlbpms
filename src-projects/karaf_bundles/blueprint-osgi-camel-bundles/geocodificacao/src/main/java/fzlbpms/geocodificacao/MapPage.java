package fzlbpms.geocodificacao;

/**
 * GET /geocodificacao/jobs/{id}/mapa: the job's points on an OpenStreetMap
 * base map (docs/features/geocodificacao-mapa.md). Leaflet comes from cdnjs and
 * the tiles from tile.openstreetmap.org, in the user's browser; the points come
 * from GET .../pontos ({@link MapData}). Points are drawn on one canvas, so a
 * 19k-row file stays fluid. Every value from the file is set with textContent,
 * never as HTML.
 */
final class MapPage {

	private MapPage() {
	}

	static String html(String fileName) {
		return "<!DOCTYPE html>\n<html lang=\"pt-BR\"><head><meta charset=\"utf-8\">"
				+ "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
				+ "<title>Mapa — " + Html.esc(fileName) + "</title>"
				+ "<link rel=\"stylesheet\" href=\"https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css\" crossorigin=\"anonymous\">"
				+ "<style>" + CSS + "</style></head><body>"
				+ "<header><div class=\"t\"><a href=\".\">&larr; Voltar</a><h1>" + Html.esc(fileName) + "</h1>"
				+ "<p id=\"st\">Carregando pontos…</p></div>"
				+ "<div class=\"f\"><label>UF <select id=\"uf\"><option value=\"\">Todas</option></select></label>"
				+ "<span id=\"lg\"></span><input id=\"q\" type=\"search\" placeholder=\"Buscar nome, município…\"></div></header>"
				+ "<div id=\"map\"></div>"
				+ "<script src=\"https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js\" crossorigin=\"anonymous\"></script>"
				+ "<script>" + JS + "</script></body></html>\n";
	}

	private static final String CSS = ""
			+ "*{box-sizing:border-box}html,body{height:100%;margin:0}"
			+ "body{display:flex;flex-direction:column;font:15px/1.4 system-ui,sans-serif;color:#1d2733;background:#fff}"
			+ "header{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;align-items:center;justify-content:space-between;padding:.6rem 1rem;border-bottom:1px solid #d5dbe1}"
			+ "h1{font-size:1.05rem;margin:0;word-break:break-all}.t a{font-size:.85rem;color:#1565c0}"
			+ "#st{margin:.1rem 0 0;font-size:.85rem;color:#4a5866}"
			+ ".f{display:flex;flex-wrap:wrap;gap:.4rem .9rem;align-items:center;font-size:.9rem}"
			+ "select,input{font:inherit;font-size:16px;padding:.3rem .5rem;border:1px solid #b8c2cc;border-radius:4px;min-height:36px}"
			+ "#lg label{display:inline-flex;align-items:center;gap:.3rem;margin-right:.6rem;white-space:nowrap;cursor:pointer}"
			+ "#lg i{display:inline-block;width:12px;height:12px;border-radius:50%;border:1px solid #0003}"
			+ "#map{flex:1;min-height:300px}"
			+ ".p b{display:block;font-size:.95rem;margin-bottom:.2rem}.p table{border-collapse:collapse;font-size:.8rem}"
			+ ".p td{padding:1px 6px 1px 0;vertical-align:top}.p td:first-child{color:#5b6875;white-space:nowrap}"
			+ "@media(max-width:600px){header{padding:.5rem .7rem}#q{width:100%}}";

	private static final String JS = "{"
			+ "const PREC={numero:['#1565c0','Número exato'],numero_aproximado:['#00897b','Número aproximado'],"
			+ "logradouro:['#f9a825','Rua'],bairro:['#ef6c00','Bairro'],municipio:['#c62828','Município'],'':['#757575','Outra']};"
			+ "const col=p=>(PREC[p]||PREC[''])[0];"
			+ "const st=document.getElementById('st'),ufSel=document.getElementById('uf'),q=document.getElementById('q'),lg=document.getElementById('lg');"
			+ "if(!window.L){st.textContent='Não foi possível carregar o mapa (Leaflet). Verifique o acesso à internet.';}else{"
			+ "const map=L.map('map',{preferCanvas:true}).setView([-14.5,-52],4);"
			+ "L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,"
			+ "attribution:'&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>'}).addTo(map);"
			+ "const layer=L.layerGroup().addTo(map),rend=L.canvas({padding:.5});let D=null,on={};"
			+ "function popup(p){const d=document.createElement('div');d.className='p';"
			+ "const b=document.createElement('b');b.textContent=p[5][1]||p[5][0]||'';d.appendChild(b);"
			+ "const t=document.createElement('table');"
			+ "const add=(k,v)=>{if(!v)return;const r=t.insertRow();r.insertCell().textContent=k;r.insertCell().textContent=v;};"
			+ "D.campos.forEach((c,i)=>add(c,p[5][i]));"
			+ "add('Encontrado',p[6]);add('Precisão',(PREC[p[2]]||PREC[''])[1]);add('Fonte',p[3]);add('Linha',String(p[4]));"
			+ "add('Lat, lon',p[0]+', '+p[1]);d.appendChild(t);return d;}"
			+ "function draw(fit){layer.clearLayers();const uf=ufSel.value,s=q.value.trim().toLowerCase();let n=0;const pts=[];"
			+ "for(const p of D.pontos){if(uf&&D.uf>=0&&p[5][D.uf]!==uf)continue;if(!on[PREC[p[2]]?p[2]:''])continue;"
			+ "if(s&&!p[5].join(' ').toLowerCase().includes(s))continue;"
			+ "L.circleMarker([p[0],p[1]],{renderer:rend,radius:5,weight:1,color:'#fff',fillColor:col(p[2]),fillOpacity:.9})"
			+ ".bindPopup(()=>popup(p),{maxWidth:340}).addTo(layer);pts.push([p[0],p[1]]);n++;}"
			+ "st.textContent=n.toLocaleString('pt-BR')+' de '+D.pontos.length.toLocaleString('pt-BR')+' pontos no mapa · '"
			+ "+D.sem.toLocaleString('pt-BR')+' de '+D.total.toLocaleString('pt-BR')+' linhas sem coordenadas';"
			+ "if(fit&&pts.length)map.fitBounds(pts,{padding:[20,20],maxZoom:15});}"
			+ "fetch('pontos',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json();}).then(d=>{D=d;"
			+ "const cnt={};for(const p of d.pontos){const k=PREC[p[2]]?p[2]:'';cnt[k]=(cnt[k]||0)+1;}"
			+ "for(const k of Object.keys(PREC)){if(!cnt[k])continue;on[k]=true;const l=document.createElement('label');"
			+ "const c=document.createElement('input');c.type='checkbox';c.checked=true;c.onchange=()=>{on[k]=c.checked;draw(false);};"
			+ "const i=document.createElement('i');i.style.background=PREC[k][0];l.append(c,i,PREC[k][1]+' ('+cnt[k]+')');lg.appendChild(l);}"
			+ "if(d.uf>=0){[...new Set(d.pontos.map(p=>p[5][d.uf]))].filter(Boolean).sort().forEach(u=>{const o=document.createElement('option');o.value=u;o.textContent=u;ufSel.appendChild(o);});}"
			+ "else ufSel.parentElement.hidden=true;"
			+ "ufSel.onchange=()=>draw(true);let tm;q.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>draw(false),250);};draw(true);"
			+ "}).catch(e=>{st.textContent='Não foi possível ler os pontos: '+e.message;});}"
			+ "}";
}
