/** ABSTRAÇÃO de tempo: regras temporais ficam determinísticas em teste. */
export interface Relogio {
  agora(): Date;
}

export class RelogioSistema implements Relogio {
  agora(): Date {
    return new Date();
  }
}

export class RelogioFixo implements Relogio {
  constructor(private readonly instante: Date) {}

  agora(): Date {
    return new Date(this.instante.getTime());
  }
}
