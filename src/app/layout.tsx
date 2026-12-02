import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '常州房地产招投标工作台',
  description:
    '集中检索常州全市房建、装修、配套工程、物业、土地出让招投标公告，跟踪变更并归档资料。',
};

// React 在开发模式下会为组件渲染打 performance 标记；当服务端进程已运行较久，
// 其下发的 startTime 可能大于当前页面的 performance.now()，导致 Performance.measure
// 因负时间戳抛错并中断首屏渲染。此处做一次防御性归一化，只修正非法区间，不影响正常测量。
const PERF_GUARD = `(function(){try{var p=window.performance;if(!p||!p.measure)return;var orig=p.measure.bind(p);p.measure=function(n,o){try{if(o&&typeof o==='object'&&typeof o.start==='number'&&typeof o.end==='number'){var s=o.start,e=o.end;if(!isFinite(s))s=0;if(!isFinite(e))e=s;if(s<0)s=0;if(e<s)e=s;o=Object.assign({},o,{start:s,end:e});}}catch(_){}try{return orig(n,o);}catch(_){return undefined;}};}catch(_){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <script dangerouslySetInnerHTML={{ __html: PERF_GUARD }} />
        {children}
      </body>
    </html>
  );
}
