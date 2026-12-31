/** Símbolo da Rota Mogiana redesenhado em vetor a partir do logo do cliente. Trocar pelo arquivo oficial quando ele chegar. */
export function Marca({ altura = 20 }: { altura?: number }) {
  return (
    <svg height={altura} viewBox="0 0 404 176" role="img" aria-label="Rota Mogiana">
      <path fill="#fff" d="M0 50h54v125H0zM52 0c38 0 73 15 99 43-10 17-18 37-21 57C112 72 84 54 52 54z" />
      <path fill="#00dcf5" d="M141 175v-25C141 60 200 0 280 0v54c-50 0-85 36-85 96v25zM263 175v-25C263 60 322 0 402 0v54c-50 0-85 36-85 96v25z" />
    </svg>
  )
}
