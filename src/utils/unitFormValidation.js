import { parseOptionalPercent } from './parsePercentInput.js';
import { WEEKDAY_ORDER } from './weeklySchedule.js';

/** Rótulos curtos dos dias (resumo de erros e atalhos). */
export const WEEKDAY_SHORT = {
  mon: 'segunda',
  tue: 'terça',
  wed: 'quarta',
  thu: 'quinta',
  fri: 'sexta',
  sat: 'sábado',
  sun: 'domingo',
};

/** Prefixo dos ids dos campos validados: unit-field-{field}. */
export const unitFieldId = (field) => 'unit-field-' + field;
export const unitFieldErrorId = (field) => 'unit-field-' + field + '-error';

function toMinutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm ?? '').trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Valida o formulário de unidade (criação e edição).
 * Retorna a lista de erros já na ordem das abas: [{ field, tab, label, message, fiscal? }].
 */
export function validateUnitForm(
  form,
  { connectOverrideInput = '', dailyOverrideInput = '', isHealthNetwork = false, withFees = false, nameLabel } = {},
) {
  const errors = [];
  if (!form) return errors;
  const push = (field, tab, label, message, extra = {}) => errors.push({ field, tab, label, message, ...extra });

  // Dados
  if (!String(form.unitName ?? '').trim()) {
    push('unitName', 'dados', nameLabel || 'Nome da unidade', 'Informe o nome.');
  }
  if (withFees && isHealthNetwork && parseOptionalPercent(dailyOverrideInput) === undefined) {
    push(
      'dailyFeePercentOverride',
      'dados',
      'Taxa de repasse',
      'Informe um percentual entre 0 e 100 ou deixe em branco para herdar.',
      { fiscal: true },
    );
  }

  // Endereço
  const zipDigits = String(form.zip ?? '').replace(/\D/g, '');
  if (!zipDigits) push('zip', 'endereco', 'CEP', 'Informe o CEP.');
  else if (zipDigits.length !== 8) push('zip', 'endereco', 'CEP', 'O CEP precisa ter 8 dígitos.');
  if (!String(form.state ?? '').trim()) push('state', 'endereco', 'UF', 'Selecione a UF.');
  if (!String(form.address ?? '').trim()) push('address', 'endereco', 'Logradouro', 'Informe o logradouro.');
  if (!String(form.neighborhood ?? '').trim()) push('neighborhood', 'endereco', 'Bairro', 'Informe o bairro.');
  if (!String(form.city ?? '').trim()) push('city', 'endereco', 'Cidade', 'Informe a cidade.');

  // Horário
  const schedule = form.weeklySchedule ?? {};
  for (const day of WEEKDAY_ORDER) {
    const row = schedule[day];
    if (!row || row.closed) continue;
    const dayName = WEEKDAY_SHORT[day];
    const open = toMinutes(row.open);
    let close = toMinutes(row.close);
    if (open == null) push('hours-' + day + '-open', 'horario', 'Abertura de ' + dayName, 'Informe a abertura.');
    if (close == null) {
      push('hours-' + day + '-close', 'horario', 'Fechamento de ' + dayName, 'Informe o fechamento.');
      continue;
    }
    // 00:00 no fechamento = meia-noite (fim do dia).
    if (close === 0) close = 24 * 60;
    if (open != null && close <= open) {
      push(
        'hours-' + day + '-close',
        'horario',
        'Fechamento de ' + dayName,
        'O fechamento precisa ser depois da abertura.',
      );
    }
  }

  // Diárias (Wellness)
  if (withFees && !isHealthNetwork) {
    if (parseOptionalPercent(connectOverrideInput) === undefined) {
      push(
        'connectFeePercentOverride',
        'diarias',
        'Taxa dos planos de assinatura',
        'Informe um percentual entre 0 e 100 ou deixe em branco para herdar.',
      );
    }
    if (parseOptionalPercent(dailyOverrideInput) === undefined) {
      push(
        'dailyFeePercentOverride',
        'diarias',
        'Taxa das diárias avulsas',
        'Informe um percentual entre 0 e 100 ou deixe em branco para herdar.',
      );
    }
  }

  return errors;
}

/** Mapa field -> mensagem, para os componentes de campo. */
export function errorsByField(errors = []) {
  const map = {};
  for (const err of errors) {
    if (!map[err.field]) map[err.field] = err.message;
  }
  return map;
}
