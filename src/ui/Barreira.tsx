import { Component, type ReactNode } from 'react'

/** Se uma tela quebrar, o usuário vê uma explicação e uma saída, nunca uma tela branca. */
export class Barreira extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state = { erro: null as Error | null }
  static getDerivedStateFromError(erro: Error) { return { erro } }
  render() {
    if (!this.state.erro) return this.props.children
    return (
      <div className="carregando" role="alert" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
        <h2>Algo saiu do esperado</h2>
        <p>Esta tela não conseguiu ser exibida. Seus dados guardados não foram perdidos.</p>
        <p className="muted peq">{this.state.erro.message}</p>
        <div className="linha-h" style={{ justifyContent: 'center' }}>
          <button className="btn prim" onClick={() => location.reload()}>Recarregar</button>
          <button className="btn" onClick={() => { indexedDB.deleteDatabase('rotta-planejamento'); localStorage.clear(); location.reload() }}>Restaurar dados de demonstração</button>
        </div>
      </div>
    )
  }
}
