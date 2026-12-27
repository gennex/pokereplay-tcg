// APP: instala la página como aplicación en el ordenador, si se abre desde la app de Claude.
// En un navegador o en la web abierta no hay nada que instalar y el botón no sale.
export async function prepararApp(boton, texto) {
  const pintar = async () => {
    const estado = await api.install.state(), abrir = estado === 'installed' && api.install.open;
    boton.hidden = !(estado === 'available' || abrir); boton.textContent = texto(abrir ? 'Abrir la app' : 'Instalar como app'); return abrir;
  };
  let api = null;
  try { api = await window.claude?.use?.('desktop'); if (!api?.install || api.fs) return; await pintar(); } catch { return; }   // con api.fs ya estamos dentro de la app
  boton.onclick = async () => { boton.disabled = true; try { if (await pintar()) await api.install.open(); else { await api.install.request(); await pintar(); } } catch { /* lo ha cancelado */ } finally { boton.disabled = false; } };
}
