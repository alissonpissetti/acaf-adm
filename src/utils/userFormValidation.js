/**
 * Validação do cadastro de usuário (criação e edição) — spec DES-6, seção 2.8.
 * Retorna a lista de erros já na ordem das abas: [{ field, tab, label, message }].
 */

/** Prefixo dos ids dos campos validados: user-field-{field}. */
export const userFieldId = (field) => 'user-field-' + field;
export const userFieldErrorId = (field) => 'user-field-' + field + '-error';

export const USER_PASSWORD_MIN = 6;

const FIELD_META = {
  name: { tab: 'dados', label: 'Nome' },
  cpf: { tab: 'dados', label: 'CPF' },
  mobilePhone: { tab: 'dados', label: 'Celular' },
  email: { tab: 'dados', label: 'E-mail' },
  password: { tab: 'dados', label: 'Senha inicial' },
};

const onlyDigits = (value) => String(value ?? '').replace(/\D/g, '');

/** CPF com 11 dígitos e dígitos verificadores corretos. */
export function isValidCpf(value) {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  const calc = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i += 1) sum += Number(digits[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(9) === Number(digits[9]) && calc(10) === Number(digits[10]);
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim());
}

/**
 * mode: 'edit' (nome, CPF, celular) | 'create' (também e-mail e senha inicial).
 */
export function validateUserForm(form, { mode = 'edit' } = {}) {
  const errors = [];
  if (!form) return errors;
  const push = (field, message) => errors.push({ field, ...FIELD_META[field], message });

  if (!String(form.name ?? '').trim()) push('name', 'Informe o nome.');

  const cpf = onlyDigits(form.cpf);
  if (cpf && !isValidCpf(cpf)) push('cpf', 'CPF inválido. Confira os números.');

  const phone = onlyDigits(form.mobilePhone);
  if (phone && phone.length !== 11) push('mobilePhone', 'Informe um celular válido com DDD.');

  if (mode === 'create') {
    if (!isValidEmail(form.email)) push('email', 'Informe um e-mail válido.');
    if (String(form.password ?? '').length < USER_PASSWORD_MIN) {
      push('password', 'A senha precisa ter ao menos ' + USER_PASSWORD_MIN + ' caracteres.');
    }
  }
  return errors;
}

/** Valida o diálogo "Definir nova senha". */
export function validateNewPassword(password, confirmation) {
  const errors = {};
  if (String(password ?? '').length < USER_PASSWORD_MIN) {
    errors.password = 'A senha precisa ter ao menos ' + USER_PASSWORD_MIN + ' caracteres.';
  }
  if (!errors.password && password !== confirmation) {
    errors.confirmation = 'As senhas não conferem.';
  }
  return errors;
}

export function errorsByField(errors = []) {
  const map = {};
  for (const err of errors) {
    if (!map[err.field]) map[err.field] = err.message;
  }
  return map;
}

/**
 * Mapeia erros da API para o campo correspondente ("CPF inválido.", "E-mail já cadastrado.",
 * duplicidade de CPF/celular). Retorna null quando o erro não é de um campo.
 */
export function mapUserApiError(message, { mode = 'edit' } = {}) {
  const text = String(message ?? '');
  let field = null;
  if (/\bCPF\b/i.test(text)) field = 'cpf';
  else if (/celular|telefone/i.test(text)) field = 'mobilePhone';
  else if (mode === 'create' && /e-?mail/i.test(text)) field = 'email';
  else if (mode === 'create' && /senha/i.test(text)) field = 'password';
  if (!field) return null;
  return { field, ...FIELD_META[field], message: text };
}
