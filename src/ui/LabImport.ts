// Dynamically loaded only by the opted-in Vite development client.
export function bindLabImport(open:(files:File[])=>Promise<void>) {
  const panel=document.createElement('div');
  panel.id='lab-import';
  panel.style.cssText='position:fixed;bottom:12px;left:12px;z-index:1000;display:flex;align-items:center;gap:10px;padding:7px 12px;background:#112535eb;color:#fff2d7;border-radius:8px;font:12px system-ui;max-width:90vw';
  const input=document.createElement('input');
  input.type='file';
  input.webkitdirectory=true;
  input.hidden=true;
  const button=document.createElement('button');
  button.textContent='导入世界包目录';
  button.style.cssText='font:inherit;color:inherit;background:#255862;cursor:pointer;border:none;padding:6px 10px;border-radius:5px';
  button.onclick=()=>input.click();
  const label=document.createElement('span'), error=document.createElement('span');
  error.setAttribute('role','alert');
  input.onchange=async()=>{
    const files=Array.from(input.files??[]);
    input.value='';
    if (!files.length) return;
    button.disabled=true;
    error.textContent='读取中…';
    try { await open(files); error.textContent=''; }
    catch(e) { error.textContent=e instanceof Error ? e.message : String(e); }
    finally { button.disabled=false; }
  };
  panel.append(button,input,label,error);
  const style = document.createElement('style');
  style.textContent = 'body:has(#title-screen[data-district="experiment"][hidden]) .scene-treatment { background: radial-gradient(ellipse,transparent 53%,#0c07152e); }';
  document.head.append(style);
  document.body.append(panel);
  return (title?:string) => { label.textContent=title ?? 'Morphogenesis Lab · 仅限本机实验'; };
}
