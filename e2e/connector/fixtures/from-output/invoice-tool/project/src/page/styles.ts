export const STYLES = `
:root { --navy: #1F2A44; --clay: #C8553D; --paper: #F6F4EF; --line: #DDD8CC; --credit: #A23B2A; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--paper); color: var(--navy); font: 16px/1.5 "Source Sans 3", system-ui, sans-serif; }
header { background: var(--navy); color: #fff; padding: 20px 24px; }
header h1 { margin: 0; font-size: 22px; font-weight: 600; }
header p { margin: 0; opacity: .7; font-size: 14px; }
main { max-width: 960px; margin: 32px auto; padding: 0 24px; }
.drop { display: block; border: 2px dashed var(--navy); border-radius: 14px; padding: 40px; text-align: center; cursor: pointer; }
.drop.over { background: #fff; border-color: var(--clay); }
.drop input { position: absolute; opacity: 0; width: 1px; }
.drop:focus-within { outline: 3px solid var(--clay); outline-offset: 3px; }
button, .button { background: var(--clay); color: #fff; border: 0; border-radius: 8px; padding: 8px 16px; font: inherit; cursor: pointer; text-decoration: none; }
.bar { display: flex; justify-content: space-between; align-items: center; margin: 24px 0 12px; }
table { width: 100%; border-collapse: collapse; background: #fff; }
th, td { padding: 10px 12px; border-bottom: 1px solid var(--line); text-align: left; }
.money { text-align: right; font-variant-numeric: tabular-nums; }
.credit .money { color: var(--credit); }
.reading { animation: pulse 1.2s ease-in-out infinite; }
@keyframes pulse { 50% { opacity: .45; } }
@media (prefers-reduced-motion: reduce) { .reading { animation: none; } }
@media (max-width: 640px) {
  thead { display: none; }
  tr { display: block; margin-bottom: 12px; border: 1px solid var(--line); border-radius: 14px; }
  td { display: flex; justify-content: space-between; border: 0; }
  td::before { content: attr(data-label); opacity: .6; }
}
`;
