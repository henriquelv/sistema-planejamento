// Ícones sólidos de um conjunto só (Phosphor, peso cheio, licença MIT). O nome é o assunto, não o desenho.
import type { Icon } from '@phosphor-icons/react'
import { ArrowClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowClockwise'
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise'
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import { TextAaIcon } from '@phosphor-icons/react/dist/csr/TextAa'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ArrowUUpLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowUUpLeft'
import { ArrowsLeftRightIcon } from '@phosphor-icons/react/dist/csr/ArrowsLeftRight'
import { ArrowsOutIcon } from '@phosphor-icons/react/dist/csr/ArrowsOut'
import { ArrowsInIcon } from '@phosphor-icons/react/dist/csr/ArrowsIn'
import { BankIcon } from '@phosphor-icons/react/dist/csr/Bank'
import { BellIcon } from '@phosphor-icons/react/dist/csr/Bell'
import { BuildingsIcon } from '@phosphor-icons/react/dist/csr/Buildings'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight'
import { CaretUpIcon } from '@phosphor-icons/react/dist/csr/CaretUp'
import { ChartBarIcon } from '@phosphor-icons/react/dist/csr/ChartBar'
import { ChartLineUpIcon } from '@phosphor-icons/react/dist/csr/ChartLineUp'
import { ChatCircleTextIcon } from '@phosphor-icons/react/dist/csr/ChatCircleText'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CoinsIcon } from '@phosphor-icons/react/dist/csr/Coins'
import { CompassIcon } from '@phosphor-icons/react/dist/csr/Compass'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import { FileTextIcon } from '@phosphor-icons/react/dist/csr/FileText'
import { FlaskIcon } from '@phosphor-icons/react/dist/csr/Flask'
import { GitBranchIcon } from '@phosphor-icons/react/dist/csr/GitBranch'
import { GraphIcon } from '@phosphor-icons/react/dist/csr/Graph'
import { GridFourIcon } from '@phosphor-icons/react/dist/csr/GridFour'
import { InfoIcon } from '@phosphor-icons/react/dist/csr/Info'
import { ListIcon } from '@phosphor-icons/react/dist/csr/List'
import { LockIcon } from '@phosphor-icons/react/dist/csr/Lock'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { MapTrifoldIcon } from '@phosphor-icons/react/dist/csr/MapTrifold'
import { MoonIcon } from '@phosphor-icons/react/dist/csr/Moon'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { PresentationChartIcon } from '@phosphor-icons/react/dist/csr/PresentationChart'
import { PrinterIcon } from '@phosphor-icons/react/dist/csr/Printer'
import { PulseIcon } from '@phosphor-icons/react/dist/csr/Pulse'
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt'
import { BinocularsIcon } from '@phosphor-icons/react/dist/csr/Binoculars'
import { PercentIcon } from '@phosphor-icons/react/dist/csr/Percent'
import { StackIcon } from '@phosphor-icons/react/dist/csr/Stack'
import { TableIcon } from '@phosphor-icons/react/dist/csr/Table'
import { RoadHorizonIcon } from '@phosphor-icons/react/dist/csr/RoadHorizon'
import { ScalesIcon } from '@phosphor-icons/react/dist/csr/Scales'
import { ShieldCheckIcon } from '@phosphor-icons/react/dist/csr/ShieldCheck'
import { SidebarSimpleIcon } from '@phosphor-icons/react/dist/csr/SidebarSimple'
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal'
import { SquaresFourIcon } from '@phosphor-icons/react/dist/csr/SquaresFour'
import { SunIcon } from '@phosphor-icons/react/dist/csr/Sun'
import { TargetIcon } from '@phosphor-icons/react/dist/csr/Target'
import { TreeStructureIcon } from '@phosphor-icons/react/dist/csr/TreeStructure'
import { TrendUpIcon } from '@phosphor-icons/react/dist/csr/TrendUp'
import { UploadSimpleIcon } from '@phosphor-icons/react/dist/csr/UploadSimple'
import { UserIcon } from '@phosphor-icons/react/dist/csr/User'
import { UsersThreeIcon } from '@phosphor-icons/react/dist/csr/UsersThree'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'

const DESENHO: Record<string, Icon> = {
  painel: SquaresFourIcon, premissas: SlidersHorizontalIcon, receita: CoinsIcon, pessoas: UsersThreeIcon, opex: ReceiptIcon, capex: BuildingsIcon, divida: BankIcon,
  dre: FileTextIcon, dre2: ChartBarIcon, fluxo: ArrowsLeftRightIcon, balanco: ScalesIcon, rede: TreeStructureIcon, alvo: TargetIcon, tendencia: TrendUpIcon, forecast: ChartLineUpIcon,
  indicador: PulseIcon, mapacustos: MapTrifoldIcon, estrada: RoadHorizonIcon, mapa: GridFourIcon, simulador: FlaskIcon, versoes: GitBranchIcon, importar: UploadSimpleIcon, escudo: ShieldCheckIcon,
  motor: GraphIcon, apresentar: PresentationChartIcon, lua: MoonIcon, sol: SunIcon, busca: MagnifyingGlassIcon, menu: ListIcon, fechar: XIcon, ok: CheckCircleIcon, alerta: WarningIcon,
  chevD: CaretDownIcon, chevR: CaretRightIcon, cima: CaretUpIcon, baixo: CaretDownIcon, baixar: DownloadSimpleIcon, imprimir: PrinterIcon, comentario: ChatCircleTextIcon, cadeado: LockIcon,
  mais: PlusIcon, desfazer: ArrowUUpLeftIcon, sino: BellIcon, guia: CompassIcon, info: InfoIcon, seta: ArrowRightIcon, expandir: ArrowsOutIcon, recolher: ArrowsInIcon, ratear: GraphIcon,
  binoculo: BinocularsIcon, porcento: PercentIcon, consolida: StackIcon, tabela: TableIcon,
  lateralD: SidebarSimpleIcon, usuario: UserIcon, letras: TextAaIcon, voltar: ArrowLeftIcon, girarE: ArrowCounterClockwiseIcon, girarD: ArrowClockwiseIcon,
}
/** Marcas de linha ficam em negrito: o desenho cheio delas é um quadro com a marca vazada. */
const DE_LINHA = new Set(['porcento', 'voltar', 'letras', 'girarE', 'girarD', 'fechar', 'mais', 'menu', 'seta', 'desfazer', 'busca', 'fluxo', 'indicador', 'tendencia', 'forecast', 'importar', 'baixar', 'expandir', 'recolher', 'premissas'])

export function Icone({ n, tam = 18 }: { n: string; tam?: number }) {
  const D = DESENHO[n] ?? DESENHO.painel
  return <D size={tam} weight={DE_LINHA.has(n) ? 'bold' : 'fill'} aria-hidden="true" focusable="false" />
}
