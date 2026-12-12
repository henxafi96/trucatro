import type { Benzivel, Canto, MotivoPontos } from '../regras';

export const NOME_CANTO: Record<Canto, string> = {
  envido: 'Envido',
  real_envido: 'Real envido',
  falta_envido: 'Falta envido',
  flor: 'Flor',
  contraflor: 'Contraflor',
  contraflor_resto: 'Contraflor e o resto',
  truco: 'Truco',
  retruco: 'Retruco',
  vale_quatro: 'Vale quatro',
};

export const NOME_BENZIVEL: Record<Benzivel, string> = {
  ...NOME_CANTO,
  vaza_seca: 'Vaza seca',
  parda_vencida: 'Parda vencida',
};

export const NOME_MOTIVO: Record<MotivoPontos, string> = {
  envido: 'envido',
  envido_nao_querido: 'envido não querido',
  flor: 'flor',
  flor_contra_flor: 'flor contra flor',
  contraflor: 'contraflor',
  contraflor_nao_querida: 'contraflor não querida',
  truco: 'ganhou a mão',
  truco_nao_querido: 'truco não querido',
  baralho: 'foi ao baralho',
};

export const NOME_RARIDADE: Record<string, string> = { comum: 'Comum', incomum: 'Incomum', raro: 'Raro' };
