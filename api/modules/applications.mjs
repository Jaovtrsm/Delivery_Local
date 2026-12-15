import { deliver, mailbox } from './mail.mjs';
import { randomUUID } from 'node:crypto';
import { db, rows } from '../database/connection.mjs';
import { fail, send } from '../http.mjs';
import { credentials } from './auth.mjs';
import { transaction, insertAccount, passwordFields } from './platform.mjs';

function text(value, max = 100) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x1f]/.test(value))
    fail(400, 'Confira os campos obrigatórios.');
  return value.trim();
}

function documentNumber(value) {
  const digits = text(value, 20).replace(/[.\s/-]/g, '');
  if (!/^(?:\d{11}|\d{14})$/.test(digits) || /^(.)\1+$/.test(digits)) fail(400, 'CPF ou CNPJ inválido.');
  for (let length = digits.length - 2; length < digits.length; length++) {
    let sum = 0;
    for (let i = 0; i < length; i++) {
      const weight = digits.length === 11 ? length + 1 - i : (length - i - 1) % 8 + 2;
      sum += Number(digits[i]) * weight;
    }
    if ((11 - sum % 11) % 11 % 10 !== Number(digits[length])) fail(400, 'Confira os dígitos do documento.');
  }
  return digits;
}

function validate(body) {
  const { email } = credentials({ email: body.email, password: '' }, false);
  if (!mailbox(email)) fail(400,'E-mail inválido.');
  const phone = text(body.phone, 25).replace(/[ ()-]/g, '');
  const address = {};
  for (const key of ['street','number','district','city','state','zip']) address[key] = text(body[key]);
  if (body.extra) address.extra = text(body.extra);
  address.state = address.state.toUpperCase();
  if (!/^[1-9]\d{9,10}$/.test(phone) || !/^\d{5}-?\d{3}$/.test(address.zip) ||
      !'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').includes(address.state))
    fail(400, 'Confira telefone com DDD, UF e CEP.');
  return { email, phone, name: text(body.name), store: text(body.store), document: documentNumber(body.document),
    address: JSON.stringify(address) };
}

function available(data, id) {
  if (db.prepare('SELECT 1 FROM applications WHERE document=? AND applicant<>?').get(data.document,id) ||
      db.prepare('SELECT 1 FROM users WHERE email=? AND id<>?').get(data.email,id))
    fail(409, 'Confira os dados ou acesse a conta existente.');
}

export async function apply({ body, res }) {
  const data = validate(body);
  const fields = await passwordFields(body.password);
  transaction(() => {
    available(data, '');
    const id = insertAccount({ ...data, password: body.password }, fields, 'applicant');
    db.prepare('INSERT INTO applications(applicant,store,document,address,submitted) VALUES(?,?,?,?,?)')
      .run(id,data.store,data.document,data.address,new Date().toISOString());
  });
  send(res,201,{ status: 'pending' });
}

function revision(body) {
  if (!Number.isSafeInteger(body.revision) || body.revision < 1) fail(400,'Revisão inválida.');
  return body.revision;
}

function changed() { fail(409, 'Solicitação alterada. Atualize a página.'); }

export function edit({ session: { sub }, body, res }) {
  const data = validate(body);
  transaction(() => {
    available(data, sub);
    const result = db.prepare(`UPDATE applications SET store=?, document=?, address=?, status='pending',
      submitted=?, revision=revision+1 WHERE applicant=? AND revision=? AND status IN ('pending','rejected')`)
      .run(data.store,data.document,data.address,new Date().toISOString(),sub,revision(body));
    if (!result.changes) changed();
    db.prepare("UPDATE users SET name=?, phone=?, email=? WHERE id=? AND role='applicant'")
      .run(data.name,data.phone,data.email,sub);
  });
  send(res,200,{ status: 'pending' });
}

function list(owner) {
  return rows(`SELECT a.*, u.name, u.phone, u.email FROM applications a JOIN users u ON u.id=a.applicant
    WHERE ? IS NULL OR a.applicant=? ORDER BY status='pending' DESC, submitted DESC`,owner,owner)
    .map(({ address, ...item }) => ({ ...item, ...JSON.parse(address),
      history: rows(`SELECT d.status,d.reason,d.decided,d.revision, u.name AS reviewer, d.reviewer AS reviewerId
        FROM decisions d JOIN users u ON u.id=d.reviewer WHERE d.applicant=? ORDER BY d.id DESC`,item.applicant)
        .map(({ reviewer, reviewerId, ...decision }) => owner ? decision : { ...decision, reviewer, reviewerId }) }));
}

export function mine({ session, res }) { send(res,200,list(session.sub)); }
export function review({ res }) { send(res,200,list(null)); }

export function decide({ session, body, res }) {
  const applicant = text(body.applicant);
  const status = body.status;
  if (!['approved','rejected'].includes(status)) fail(400,'Decisão inválida.');
  const reason = status === 'rejected' ? text(body.reason,500) : null;
  const decided = new Date().toISOString();
  const message = transaction(() => {
    const row = db.prepare(`UPDATE applications SET status=?, revision=revision+1
      WHERE applicant=? AND status='pending' AND revision=? RETURNING store`).get(status,applicant,revision(body));
    if (!row) changed();
    if (status === 'approved') {
      const id = randomUUID();
      db.prepare(`INSERT INTO establishments(id,name,description,category,category_label,delivery_fee_cents,
        min_order_cents,delivery_min,delivery_max,is_open,owner_user_id)
        VALUES(?,?,'','regional','Regional',0,0,30,60,0,?)`).run(id,row.store,applicant);
      if (!db.prepare("UPDATE users SET establishment_id=?,role='merchant' WHERE id=? AND role='applicant'")
        .run(id,applicant).changes) changed();
    }
    const { lastInsertRowid } = db.prepare('INSERT INTO decisions(applicant,reviewer,decided,revision,status,reason) VALUES(?,?,?,?,?,?)')
      .run(applicant,session.sub,decided,body.revision,status,reason);
    const content = status === 'approved' ? 'Cadastro aprovado. Entre no painel da sua loja.' :
      'Cadastro rejeitado. Corrija e reenvie. Motivo: ' + reason;
    db.prepare('INSERT INTO notifications(decision,recipient,type,content,created) VALUES(?,?,?,?,?)')
      .run(lastInsertRowid,applicant,status,content,decided);
    const { email } = db.prepare('SELECT email FROM users WHERE id=?').get(applicant);
    return { email, lastInsertRowid };
  });
  send(res,200,{ status, notification: 'created' });
  void deliver('decision',message.email,'Pertô · Cadastro de estabelecimento',
    status === 'approved' ? 'Cadastro aprovado. Consulte os detalhes na área de cadastro do estabelecimento.' :
      `Pertô · Cadastro rejeitado.\nMotivo: ${reason}\n\nAcesse a área de cadastro do estabelecimento, corrija os dados e reenvie a solicitação.`,
    message.lastInsertRowid);
}

export function inbox({ session, res, req, body }) {
  if (req.method === 'GET') return send(res,200,rows(`SELECT decision,type,content,created,read_at
    FROM notifications WHERE recipient=? ORDER BY decision DESC`,session.sub));
  if (!Number.isSafeInteger(body.decision)) fail(400,'Identificador inválido.');
  const result = db.prepare('UPDATE notifications SET read_at=coalesce(read_at,?) WHERE decision=? AND recipient=?')
    .run(new Date().toISOString(),body.decision,session.sub);
  if (!result.changes) fail(404,'Notificação não encontrada.');
  send(res,200,{ ok:true });
}
