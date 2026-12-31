import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, statSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const site = fileURLToPath(new URL('../site/', import.meta.url));
if (!process.argv[2]) throw Error('Usage: node scripts/import-articles.mjs <installed legacy Astro project>');
const legacy = resolve(process.argv[2]);
const requireOld = createRequire(join(legacy, 'package.json'));
const load = name => import(pathToFileURL(requireOld.resolve(name)));
const { load: html } = requireOld('cheerio');
const { load: yaml } = requireOld('js-yaml');
const { unified } = await load('unified');
const processor = unified();
for (const name of ['remark-parse', 'remark-gfm', 'remark-math', 'remark-rehype', 'rehype-raw', 'rehype-katex', 'rehype-stringify']) {
  const options = name === 'remark-rehype' ? {allowDangerousHtml: true} : name === 'rehype-katex' ? {output: 'mathml', strict: 'ignore'} : {};
  processor.use((await load(name)).default, options);
}
const home = html(readFileSync(join(site, 'index.html'), 'utf8'));
const rail = home('.profile-rail').clone();
const name = rail.find('#name');
name.replaceWith(home('<p id="name"></p>').append(name.contents()));
const nav = home('.site-header').clone();
nav.find('a[aria-current]').removeAttr('aria-current');
nav.find('a[href^="#"]').each((_, el) => {
  const a = home(el);
  a.attr({'href': '/' + a.attr('href'), 'data-site-link': ''});
});
rail.find('img[src]').each((_, el) => {
  const img = home(el);
  img.attr('src', new URL(img.attr('src'), 'https://cg-hu.github.io/').pathname);
});
const chrome = rail.prop('outerHTML') + nav.prop('outerHTML');
const entries = [
  ['gemtalk','GemtTalk','GemTalk','paper'], ['slddm','SLDDM-TPG','SLDDM-TPG','paper'],
  ['huggingr4','HuggingR4','HuggingR⁴','paper'], ['quantization','Quantization','Diffusion Model Quantization','paper'],
  ['editmod','EditMod','EditMod','paper'], ['mcpo','MCPO','MCPO','paper'],
  ['tencent','Tencent-Intern','Tencent QQ GY-Lab','job','Real-time interactive video generation at Tencent QQ GY-Lab'],
  ['kuaishou','Kuaishou-Intern','Kuaishou','job','Intelligent video editing for social commerce at Kuaishou'],
  ['csg',null,'China Southern Power Grid','job','Visual safety monitoring at China Southern Power Grid'],
  ['video-benchmark','Video-Model-Benchmark','Video generation benchmark','note','Inference benchmarks for six audio–video generation models']
];
const scales = new Set(['yanshi_1.mp4','yanshi_2.mp4','yanshi_3.mp4','inference-fps-test.mp4']);
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const trans = (zh,en) => `<span data-en="${escape(en)}">${escape(zh)}</span>`;
const link = (url,zh,en) => `<a data-site-link href="${escape(url)}">${trans(zh,en)}</a>`;
function copyMedia(url) {
  if (!/^\/assets\/(images|videos)\/[\w./-]+$/u.test(url) || url.includes('..')) throw Error(`Unexpected public asset: ${url}`);
  const src = join(legacy,'public',url), dest = join(site,url);
  mkdirSync(dirname(dest), {recursive:true});
  if (scales.has(url.split('/').pop())) {
    if (!existsSync(dest)) execFileSync('ffmpeg',['-v','error','-nostdin','-n','-i',src,'-map','0:v:0','-map','0:a:0?','-vf','fps=30,scale=1280:-2','-c:v','libx264','-threads','2','-preset','veryfast','-crf','25','-c:a','aac','-b:a','112k','-movflags','+faststart',dest]);
  } else if (url.endsWith('.mp4') && statSync(src).size > 8 * 1024 ** 2) {
    if (!existsSync(dest) || statSync(dest).size === statSync(src).size) {
      const bitrate = url.includes('/gemtalk/') ? '1700k' : '430k';
      execFileSync('ffmpeg',['-v','error','-nostdin','-y','-i',src,'-map','0:v:0','-map','0:a:0?','-vf',"scale='min(iw,1280)':-2",'-c:v','libx264','-threads','2','-preset','veryfast','-crf','23','-maxrate',bitrate,'-bufsize',bitrate,'-c:a','aac','-b:a','96k','-movflags','+faststart',dest+'.web.mp4']);
      renameSync(dest+'.web.mp4',dest);
    }
  } else copyFileSync(src,dest);
  if (!statSync(dest).size) throw Error(`Empty media file: ${dest}`);
}
const extra = {
  editmod:['以源图像为起点，在多尺度自回归预测中仅更新编辑指令要求改变的内容，无需反演或测试时优化。','Starting from the source image, EditMod updates only the requested change across autoregressive scales, without inversion or test-time optimization.'],
  mcpo:['将模型选型转化为强化学习任务，用动态身份掩码、轨迹剪枝和反事实优势估计训练选型策略。','MCPO trains a model-selection policy using dynamic identity masking, trajectory pruning, and counterfactual advantage estimation.'],
  'video-benchmark':['在单卡 H20 上统一测试六种音视频生成模型，记录推理时间、显存占用，并用相同场景对比生成效果。','A single-H20 comparison of six audio–video generators, with inference times, memory usage and side-by-side samples for matched scenes.']
};
const selected = process.argv.slice(3);
for (const [slug, source, short, type, enTitle] of entries) {
  if (selected.length && !selected.includes(slug)) continue;
  const record = home(`#${slug}`), sec = type === 'paper' ? 'publications' : 'experience';
  let meta, raw;
  if (source) {
    const match = readFileSync(join(legacy,'src/content/blog',`${source}.md`),'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    meta = yaml(match[1]); raw = match[2].replace(/^:::note\s*\n([\s\S]*?)\n:::\s*$/m,(_,s)=>s.split('\n').map(line=>'> '+line).join('\n'));
  } else {
    meta = {title:'南方电网 · 变电站作业安全识别与设备检测',cover:'/assets/images/logo/company/csg.png'};
    raw = '';
  }
  const body = html(String(await processor.process(raw)),null,false);
  body('script,iframe,object,embed,style,form,link').remove();
  body('*').each((_,el)=>{ for (const name of Object.keys(el.attribs??{})) if (/^on/i.test(name)) body(el).removeAttr(name); });
  body('[style]').each((_,el)=>{const node=body(el); if(node.is('div') && node.attr('style').includes('display:grid')) node.addClass('sample-grid'); node.removeAttr('style');});
  const toc = [];
  body('h2').each((i,el)=>{const id=`section-${i+1}`; body(el).attr('id',id); toc.push(`<a href="#${id}">${escape(body(el).text())}</a>`);});
  body('table').wrap('<div class="table-scroll" tabindex="0"></div>');
  body('img,video').each((i,el)=>{
    const n=body(el), src=n.attr('src'); copyMedia(src);
    if(n.is('img')) { n.attr({loading:'lazy',decoding:'async'}); return; }
    const poster=`/assets/posters/${slug}/${src.split('/').pop().replace(/\.mp4$/,'.jpg')}`;
    mkdirSync(dirname(join(site,poster)),{recursive:true});
    if (!existsSync(join(site,poster))) execFileSync('ffmpeg',['-v','error','-nostdin','-n','-ss','0.25','-i',join(legacy,'public',src),'-frames:v','1','-vf','scale=480:-2','-q:v','5',join(site,poster)]);
    n.attr({controls:'',playsinline:'',preload:'none',poster,'aria-label':n.parent().find('span,figcaption').text() || `${short} · ${i+1}`}).removeAttr('autoplay');
  });
  copyMedia(meta.cover);
  const summary = record.find('.work-points').first().prop('outerHTML') ?? (extra[slug] ? `<p>${trans(...extra[slug])}</p>` : '');
  const byline = record.find('.authors').first().prop('outerHTML') ?? '';
  const category = type === 'paper' ? ['论文','Paper'] : type === 'job' ? ['实习','Internship'] : ['研究记录','Research note'];
  const status = record.find(type==='paper'?'.venue':'time').first().prop('outerHTML') ?? (meta.status ? `<p class="venue">${trans('旧站记录：AAAI 2027 在审',`At the time of the original report: ${meta.status}`)}</p>` : '');
  const links = Object.entries({arXiv:meta.arxiv,PDF:meta.arxiv?.replace('/abs/','/pdf/'),Code:meta.github}).filter(([,v])=>v).map(([k,v])=>`<a href="${escape(v)}">${k}</a>`).join('');
  const path=`/work/${slug}/`, back=`/#${record.is('article') ? slug : (slug==='video-benchmark' ? 'research' : sec)}`;
  const info = slug==='tencent' ? `<p>${trans('项目成果：推出实时可交互数字人 QIntercation-v1。','Project release: QIntercation-v1, a digital human that users can interact with in real time.')}</p>` : '';
  const stage = slug==='tencent' ? `<p class="stage-note">${trans('下文记录早期 8 步模型与当时的演示；上方简历摘要为后续 4 步版本的测试结果。','The original report below describes the earlier eight-step model and its demos. The résumé summary above gives the later four-step results.')}</p>` : '';
  const original = source ? `<section class="archive"><h2>${trans('项目原文','Original report · Chinese')}</h2>${stage}${toc.length ? `<details class="toc"><summary>${trans('文章目录','Contents (Chinese)')}</summary><div lang="zh-CN">${toc.join('')}</div></details>`:''}<div class="prose" lang="zh-CN">${body.html()}</div></section>` : `<section><h2>${trans('岗位与项目范围','Role and scope')}</h2><p>${trans('在广州、海南参与数字变电事业部的视觉算法工作，负责变电场景下作业人员安全行为识别，并参与变电站内 17 种带电部件的识别。','I worked on vision algorithms for digital substations in Guangzhou and Hainan, recognizing worker safety behaviors and identifying 17 types of energized equipment.')}</p></section>`;
  const title = escape(meta.title);
  const out=`<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Chenggong Hu</title><link rel="canonical" href="https://cg-hu.github.io${path}"><link rel="icon" href="/icons/菠萝.svg" type="image/svg+xml"><link rel="stylesheet" href="/profile.css"><link rel="stylesheet" href="/work/detail.css"><script src="/profile.js" defer></script></head>\n<body class="detail"><a class="skip" href="#article">${trans('跳到正文','Skip to article')}</a><div class="page-layout">${chrome}<main tabindex="0" aria-labelledby="article-title"><header id="article" class="article-header" tabindex="-1"><p class="eyebrow">${trans(...category)} <span aria-hidden="true"> / </span> ${escape(short)}</p><h1 id="article-title"${enTitle?' data-en="'+escape(enTitle)+'"':''}>${title}</h1>${status}${byline}${links?'<div class="paper-links">'+links+'</div>':''}</header><section><h2>${trans(type==='job'?'我的工作':'研究概览',type==='job'?'My work':'Overview')}</h2>${info}${summary}</section><figure class="cover${slug==='csg'?' logo-cover':''}"><img src="${escape(meta.cover)}" alt="${escape(short)}" decoding="async"></figure>${original}<footer>${link(back,'← 返回主页对应条目','← Back to homepage entry')}<a href="#article">${trans('回到页首','Back to top')}</a></footer></main></div></body></html>\n`;
  const dest=join(site,path,'index.html'); mkdirSync(dirname(dest),{recursive:true}); writeFileSync(dest,out); console.log(`${slug}: ${body('img').length} images, ${body('video').length} videos`);
}
