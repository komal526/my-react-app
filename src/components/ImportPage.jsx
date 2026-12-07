import { useState } from "react";

export default function ImportPage({ onBack, onFile, admin = false, onTemplate }) {
  const [err, setErr] = useState("");
  const go = async (f) => setErr((await onFile(f)) || "");
  return (
    <div className="narrow">
      <button className="link" onClick={onBack}>← Back to dashboard</button>
      <h1>Import an existing HTML page</h1>
      <p className="mut">Upload one .html file. It opens exactly as designed, and you can then edit it visually, in code, or both.</p>
      <div className="panel"><b>1. Upload</b>
        <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); go(e.dataTransfer.files[0]); }}>
          <div className="up">⤒</div><b>Drop your .html here</b><span className="mut">Up to 20 MB. Static pages only (no build step needed).</span>
          <label className="btn">Choose file<input hidden type="file" accept=".html,.htm" onChange={(e) => { go(e.target.files[0]); e.target.value = ""; }} /></label>
          {err && <span className="red">{err}</span>}
        </div>
      </div>
      {admin && onTemplate && <div className="panel imp-tpl"><b>⬆ Import as a template (super admin)</b><p className="mut">Add a page to <b>Templates</b> for every account — with its name, type and category. Go to Templates and press <b>Import template</b>.</p><button className="btn" onClick={() => { onTemplate(); setTimeout(() => { const b = document.querySelector(".tg-imp"); if (b) b.click(); }, 400); }}>Import a template →</button></div>}
    </div>
  );
}
