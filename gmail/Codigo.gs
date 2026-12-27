// Cola em script.google.com. Muda o TOKEN para um código comprido só teu.
const TOKEN = 'MUDA-ISTO';
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const out = v => ContentService.createTextOutput(JSON.stringify(v));
  if (TOKEN === 'MUDA-ISTO' || d.token !== TOKEN) return out({ erro: 'código errado ou por definir' });
  if (d.acao === 'ler_emails') return out(GmailApp.search(d.consulta || 'in:inbox', 0, 10).map(t => {
    const m = t.getMessages().pop();
    return { id: m.getId(), de: m.getFrom(), assunto: m.getSubject(), data: m.getDate(), inicio: m.getPlainBody().slice(0, 200) };
  }));
  if (d.acao === 'abrir_email') {
    const m = GmailApp.getMessageById(d.id);
    return out({ de: m.getFrom(), assunto: m.getSubject(), texto: m.getPlainBody().slice(0, 6000) });
  }
  if (d.acao === 'enviar_email') { GmailApp.sendEmail(d.para, d.assunto, d.corpo); return out({ ok: 'enviado' }); }
  const cal = CalendarApp.getDefaultCalendar();
  if (d.acao === 'ver_agenda') {
    const now = new Date(), end = new Date(now.getTime() + (d.dias || 1) * 864e5);
    return out(cal.getEvents(now, end).map(v => ({ titulo: v.getTitle(), inicio: v.getStartTime(), fim: v.getEndTime() })));
  }
  if (d.acao === 'criar_evento') {
    const ini = new Date(d.inicio);
    cal.createEvent(d.titulo, ini, new Date(ini.getTime() + (d.minutos || 60) * 6e4));
    return out({ ok: 'criado' });
  }
  return out({ erro: 'ação desconhecida' });
}
