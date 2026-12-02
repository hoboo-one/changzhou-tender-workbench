import { useEffect, useState } from 'react';

const MOBILE_BREAKPOINT = 768;

/** 是否为移动端宽度；首帧固定返回 false，避免 SSR 与客户端不一致 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return isMobile;
}
