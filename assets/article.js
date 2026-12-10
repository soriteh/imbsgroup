import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';
const db=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const base='https://soriteh.github.io/imbsgroup/';
const slug=new URLSearchParams(location.search).get('slug');
const title=document.getElementById('articleTitle'),body=document.getElementById('articleBody'),status=document.getElementById('articleStatus'),image=document.getElementById('articleImage'),date=document.getElementById('articleDate');
const safeUrl=value=>{try{const u=new URL(value,location.href);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}};
function meta(name,content,property=false){let el=document.head.querySelector((property?'meta[property="':'meta[name="')+name+'"]');if(!el){el=document.createElement('meta');el.setAttribute(property?'property':'name',name);document.head.append(el)}el.content=content}
function textFromHtml(html){const el=document.createElement('div');el.innerHTML=html||'';return (el.textContent||'').replace(/\s+/g,' ').trim()}
async function init(){
 if(!slug){status.textContent='Aucun article n’a été spécifié.';title.textContent='Article introuvable';return}
 const {data,error}=await db.from('articles').select('title,slug,excerpt,body,cover_image_url,published_at').eq('slug',slug).eq('status','published').maybeSingle();
 if(error||!data){status.textContent='Cette publication est introuvable ou n’est plus disponible.';title.textContent='Article introuvable';document.title='Article introuvable | IMBS Group SARL';return}
 const summary=(data.excerpt||textFromHtml(data.body).slice(0,155)||'Actualité d’IMBS Group SARL en Guinée.').slice(0,160);
 const canonical=base+'article.html?slug='+encodeURIComponent(data.slug);
 title.textContent=data.title;body.replaceChildren(safeArticleFragment(data.body||''));date.textContent=data.published_at?new Date(data.published_at).toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'}):'';
 const photo=safeUrl(data.cover_image_url);if(photo){image.src=photo;image.alt=data.title;image.classList.remove('hidden')}
 document.title=data.title+' | IMBS Group SARL';
 const absoluteImage=photo||base+'assets/imbs-logo.svg';
 document.querySelector('link[rel="canonical"]').href=canonical;
 meta('description',summary);meta('og:title',document.title,true);meta('og:description',summary,true);meta('og:url',canonical,true);meta('og:image',absoluteImage,true);meta('twitter:title',document.title);meta('twitter:description',summary);meta('twitter:image',absoluteImage);
 const schema={'@context':'https://schema.org','@type':'Article','headline':data.title,'description':summary,'image':absoluteImage,'datePublished':data.published_at||undefined,'mainEntityOfPage':canonical,'publisher':{'@type':'Organization','name':'IMBS Group SARL','url':base}};
 const ld=document.createElement('script');ld.type='application/ld+json';ld.textContent=JSON.stringify(schema);document.head.append(ld);
}
init().catch(error=>{console.error(error);status.textContent='Impossible de charger cette publication. Réessayez plus tard.'});
