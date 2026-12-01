// A small local speed log (no server, nothing leaves the computer): for each page opened, how long it took to show and how slow
// the slowest click or key press was. Moving between sections opens a new page, so this times every section switch.
// Kept in localStorage under PERF_LOG_KEY (the last 200 pages). To read it: open the developer tools (in a debug build of the
// desktop app, or the browser) and run `examorPerf()` in the console. Any failure is ignored: the log must never affect the app.
//
// Each entry, all times in ms from the moment the page was asked for (the click on the previous page):
//   page  the section's path        fcp  first paint of content     lcp  the largest piece of content painted
//   load  the page's files loaded   inp  the slowest interaction (click or key press until the screen answered); 0 = none
export const PERF_LOG_KEY = "examor.perf";

export const PERF_LOG_SCRIPT = `try{(function(){
var K=${JSON.stringify(PERF_LOG_KEY)},id=Date.now()+"-"+Math.random().toString(36).slice(2,7),r=Math.round;
var e={at:new Date().toISOString(),page:location.pathname.replace(/\\.html$/,"")||"/",fcp:null,lcp:null,load:null,inp:0};
function obs(t,f,o){try{new PerformanceObserver(function(l){l.getEntries().forEach(f)}).observe(Object.assign({type:t,buffered:true},o||{}))}catch(x){}}
obs("paint",function(p){if(p.name==="first-contentful-paint")e.fcp=r(p.startTime)});
obs("largest-contentful-paint",function(p){e.lcp=r(p.startTime)});
obs("event",function(p){if(p.interactionId&&p.duration>e.inp)e.inp=r(p.duration)},{durationThreshold:40});
addEventListener("load",function(){setTimeout(function(){try{var n=performance.getEntriesByType("navigation")[0];if(n)e.load=r(n.loadEventEnd||n.duration)}catch(x){}},0)});
function save(){try{var a=JSON.parse(localStorage.getItem(K)||"[]");if(!Array.isArray(a))a=[];var i=-1;for(var j=0;j<a.length;j++)if(a[j]&&a[j].id===id)i=j;var v=Object.assign({id:id},e);if(i>=0)a[i]=v;else a.push(v);localStorage.setItem(K,JSON.stringify(a.slice(-200)))}catch(x){}}
addEventListener("pagehide",save);
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")save()});
window.examorPerf=function(){var a=[];try{a=JSON.parse(localStorage.getItem(K)||"[]")}catch(x){}console.table(a);return a};
})()}catch(x){}`;
