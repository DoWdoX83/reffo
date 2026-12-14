import { Avatar, Badge, type BadgeTone, Card, cn, LogoMark, StatCard } from "@reffo/ui";
import { formatMoney } from "@reffo/utils/money";
import {
  BadgeEuro,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  FileSignature,
  Home,
  Landmark,
  Send,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import type { MockupKind } from "@/content/features";

const eur = (minor: number) => formatMoney(minor, "EUR");

/** Decorative product visuals built from the real UI kit; exposed to assistive tech as one image. */
function Visual({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="img" aria-label={label} className={cn("select-none", className)}>
      {children}
    </div>
  );
}

function Window({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-card border-border bg-background shadow-overlay overflow-hidden border",
        className,
      )}
    >
      <div className="border-border bg-surface flex h-9 items-center gap-1.5 border-b px-4">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
      </div>
      {children}
    </div>
  );
}

const DEALS: {
  ref: string;
  prospect: string;
  partner: string;
  amount: number;
  stage: string;
  tone: BadgeTone;
}[] = [
  {
    ref: "AFF-00128",
    prospect: "Boulangerie Martin",
    partner: "Sophie Laurent",
    amount: 1_250_000,
    stage: "Signée",
    tone: "success",
  },
  {
    ref: "AFF-00127",
    prospect: "Garage Dupont",
    partner: "Karim Benali",
    amount: 480_000,
    stage: "En cours",
    tone: "info",
  },
  {
    ref: "AFF-00126",
    prospect: "Cabinet Morel",
    partner: "Sophie Laurent",
    amount: 920_000,
    stage: "Nouvelle",
    tone: "brand",
  },
  {
    ref: "AFF-00125",
    prospect: "Studio Lumen",
    partner: "Julie Perrin",
    amount: 2_100_000,
    stage: "Encaissée",
    tone: "accent",
  },
];

function DealsTable({ rows = DEALS }: { rows?: typeof DEALS }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-border flex items-center justify-between border-b px-4 py-3">
        <p className="text-fg text-sm font-semibold">Affaires récentes</p>
        <Badge tone="neutral">{rows.length} affaires</Badge>
      </div>
      <ul className="divide-border divide-y">
        {rows.map((deal) => (
          <li key={deal.ref} className="flex items-center gap-3 px-4 py-3">
            <span className="bg-surface-muted text-fg-subtle flex size-8 shrink-0 items-center justify-center rounded-[0.6rem]">
              <BriefcaseBusiness className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-fg truncate text-sm font-medium">{deal.prospect}</span>
              <span className="text-fg-muted truncate text-xs">
                {deal.ref} · par {deal.partner}
              </span>
            </span>
            <span className="tabular text-fg hidden text-sm font-medium sm:block">
              {eur(deal.amount)}
            </span>
            <Badge tone={deal.tone} dot>
              {deal.stage}
            </Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function NotificationCard({ className }: { className?: string }) {
  return (
    <Card className={cn("shadow-overlay flex w-72 items-start gap-3 p-3.5", className)}>
      <span className="bg-primary-soft text-primary-fg-soft flex size-9 shrink-0 items-center justify-center rounded-full">
        <FileSignature className="size-4" />
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-fg text-sm font-semibold">Affaire signée</span>
        <span className="text-fg-muted text-xs leading-relaxed">
          Boulangerie Martin a signé. Votre commission : {eur(125_000)}.
        </span>
        <span className="text-fg-subtle text-[11px]">à l&apos;instant</span>
      </span>
      <span className="bg-brand mt-1.5 size-2 shrink-0 rounded-full" />
    </Card>
  );
}

function Phone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("bg-fg shadow-overlay w-60 rounded-[2.2rem] p-2.5", className)}>
      <div className="bg-background relative overflow-hidden rounded-[1.7rem]">
        <div className="bg-fg absolute top-2 left-1/2 h-5 w-20 -translate-x-1/2 rounded-full" />
        <div className="flex flex-col gap-3 px-3.5 pt-10 pb-4">{children}</div>
      </div>
    </div>
  );
}

function PartnerScreen() {
  return (
    <>
      <div className="flex items-center justify-between">
        <LogoMark className="h-5" />
        <span className="relative">
          <Bell className="text-fg size-4" />
          <span className="bg-primary absolute -top-1.5 -right-1.5 flex size-3.5 items-center justify-center rounded-full text-[8px] font-bold text-white">
            2
          </span>
        </span>
      </div>
      <div>
        <p className="text-fg text-base font-bold tracking-tight">Bonjour Sophie 👋</p>
        <p className="text-fg-muted text-[11px]">Voici où en sont vos recommandations.</p>
      </div>
      <div className="bg-primary flex h-9 items-center justify-center gap-1.5 rounded-[0.7rem] text-xs font-medium text-white">
        <Send className="size-3.5" /> Transmettre une affaire
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Card className="p-2.5">
          <p className="text-fg-muted text-[10px]">Commissions dues</p>
          <p className="tabular text-fg text-sm font-semibold">{eur(187_500)}</p>
        </Card>
        <Card className="p-2.5">
          <p className="text-fg-muted text-[10px]">Affaires signées</p>
          <p className="tabular text-fg text-sm font-semibold">7</p>
        </Card>
      </div>
      <Card className="divide-border divide-y">
        {[
          ["Boulangerie Martin", "Signée", "success"],
          ["Cabinet Morel", "Nouvelle", "brand"],
          ["Pharmacie Roux", "En cours", "info"],
        ].map(([name, stage, tone]) => (
          <div key={name} className="flex items-center justify-between gap-2 px-2.5 py-2">
            <span className="text-fg truncate text-[11px] font-medium">{name}</span>
            <Badge tone={tone as BadgeTone} className="px-1.5 text-[9px]">
              {stage}
            </Badge>
          </div>
        ))}
      </Card>
    </>
  );
}

const NAV = [
  { icon: Home, label: "Accueil" },
  { icon: BriefcaseBusiness, label: "Affaires", active: true },
  { icon: Users, label: "Partenaires" },
  { icon: BadgeEuro, label: "Commissions" },
  { icon: Wallet, label: "Paiements" },
  { icon: BarChart3, label: "Statistiques" },
];

/** Home page hero: the company workspace, with the partner app and a live notification. */
export function HeroVisual() {
  return (
    <Visual
      label="Aperçu de Reffo : tableau de bord entreprise avec les affaires apportées, espace apporteur mobile et notification de signature"
      className="relative mx-auto w-full max-w-5xl text-left"
    >
      <Window>
        <div className="flex">
          <aside className="border-border bg-surface hidden w-48 shrink-0 flex-col gap-1 border-r p-3 md:flex">
            <div className="mb-3 px-2 pt-1">
              <LogoMark className="h-6" />
            </div>
            {NAV.map(({ icon: Icon, label, active }) => (
              <span
                key={label}
                className={cn(
                  "flex items-center gap-2.5 rounded-[0.6rem] px-2.5 py-2 text-[13px] font-medium",
                  active ? "bg-primary-soft text-primary-fg-soft" : "text-fg-muted",
                )}
              >
                <Icon className="size-4" />
                {label}
              </span>
            ))}
          </aside>
          <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-fg text-lg font-bold tracking-tight">Bonjour Dorian</p>
                <p className="text-fg-muted text-xs">3 nouvelles recommandations cette semaine</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="relative">
                  <Bell className="text-fg size-5" />
                  <span className="bg-primary ring-background absolute -top-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white ring-2">
                    3
                  </span>
                </span>
                <Avatar name="Dorian D" size="sm" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard
                label="CA signé"
                value={eur(4_750_000)}
                hint="+18 % vs mois dernier"
                icon={TrendingUp}
              />
              <StatCard
                label="Taux de conversion"
                value="42 %"
                hint="12 affaires signées"
                icon={BarChart3}
              />
              <StatCard
                label="Commissions dues"
                value={eur(392_000)}
                hint="Versement le 5"
                icon={BadgeEuro}
              />
            </div>
            <DealsTable />
          </div>
        </div>
      </Window>
      <Phone className="absolute -bottom-10 -left-4 hidden scale-90 lg:block xl:-left-16">
        <PartnerScreen />
      </Phone>
      <NotificationCard className="absolute -top-6 -right-4 hidden md:flex xl:-right-12" />
    </Visual>
  );
}

function PipelineVisual() {
  const columns: { title: string; tone: BadgeTone; items: [string, number][] }[] = [
    {
      title: "Nouvelles",
      tone: "brand",
      items: [
        ["Cabinet Morel", 920_000],
        ["Pharmacie Roux", 340_000],
      ],
    },
    { title: "En cours", tone: "info", items: [["Garage Dupont", 480_000]] },
    {
      title: "Signées",
      tone: "success",
      items: [
        ["Boulangerie Martin", 1_250_000],
        ["Studio Lumen", 2_100_000],
      ],
    },
  ];
  return (
    <Visual
      label="Pipeline des affaires apportées, par étape"
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      {columns.map((column) => (
        <div
          key={column.title}
          className="bg-surface-muted/70 rounded-card flex flex-col gap-2 p-3"
        >
          <div className="flex items-center justify-between px-1">
            <Badge tone={column.tone} dot>
              {column.title}
            </Badge>
            <span className="text-fg-muted text-xs">{column.items.length}</span>
          </div>
          {column.items.map(([name, amount]) => (
            <Card key={name} className="flex flex-col gap-1 p-3">
              <span className="text-fg text-sm font-medium">{name}</span>
              <span className="tabular text-fg-muted text-xs">{eur(amount)} HT</span>
            </Card>
          ))}
        </div>
      ))}
    </Visual>
  );
}

function TiersVisual() {
  const tiers = [
    { label: "Affaires 1 à 5", rate: "10 %", width: "w-2/5" },
    { label: "Affaires 6 à 10", rate: "12 %", width: "w-3/5" },
    { label: "À partir de la 11e", rate: "15 %", width: "w-full" },
  ];
  return (
    <Visual label="Barème de commission par paliers avec simulation">
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-fg font-semibold">Barème partenaires 2027</p>
            <p className="text-fg-muted text-sm">
              Paliers selon le nombre d&apos;affaires · remise à zéro chaque année
            </p>
          </div>
          <Badge tone="brand">Progressif</Badge>
        </div>
        <div className="flex flex-col gap-3">
          {tiers.map((tier) => (
            <div key={tier.label} className="flex items-center gap-3">
              <span className="text-fg-muted w-36 shrink-0 text-sm">{tier.label}</span>
              <span className="bg-surface-muted h-7 flex-1 overflow-hidden rounded-full">
                <span
                  className={cn(
                    "bg-brand/85 flex h-full items-center justify-end rounded-full pr-3 text-xs font-semibold text-white",
                    tier.width,
                  )}
                >
                  {tier.rate}
                </span>
              </span>
            </div>
          ))}
        </div>
        <div className="bg-primary-soft rounded-control flex items-center justify-between px-4 py-3">
          <span className="text-primary-fg-soft text-sm font-medium">
            Simulation : 12 affaires de 8 000 €
          </span>
          <span className="tabular text-primary-fg-soft font-semibold">{eur(1_120_000)}</span>
        </div>
      </Card>
    </Visual>
  );
}

function ContractVisual() {
  return (
    <Visual label="Contrat d'apporteur d'affaires signé par les deux parties">
      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="bg-primary-soft text-primary-fg-soft flex size-10 items-center justify-center rounded-full">
              <FileSignature className="size-5" />
            </span>
            <div>
              <p className="text-fg font-semibold">Contrat d&apos;apporteur d&apos;affaires</p>
              <p className="text-fg-muted text-sm">CTR-2027-0042 · Barème partenaires 2027</p>
            </div>
          </div>
          <Badge tone="success" dot>
            Signé
          </Badge>
        </div>
        <div className="border-border rounded-control space-y-2 border border-dashed p-4">
          {[
            "Article 1 : Objet de la mission",
            "Article 2 : Rémunération de l'apporteur",
            "Article 3 : Versement des commissions",
            "Article 4 : Durée et résiliation",
          ].map((line) => (
            <div key={line} className="flex flex-col gap-1.5">
              <span className="text-fg text-xs font-semibold">{line}</span>
              <span className="bg-surface-muted h-1.5 w-full rounded-full" />
              <span className="bg-surface-muted h-1.5 w-4/5 rounded-full" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            ["Signé par l'entreprise", "12 déc. 2026, 10:14"],
            ["Signé par l'apporteur", "12 déc. 2026, 18:02"],
          ].map(([label, date]) => (
            <div key={label} className="bg-surface-muted/70 rounded-control p-3">
              <p className="text-fg-muted text-xs">{label}</p>
              <p className="text-fg text-sm font-medium">{date}</p>
            </div>
          ))}
        </div>
      </Card>
    </Visual>
  );
}

function PaymentsVisual() {
  const rows: [string, number, string, BadgeTone][] = [
    ["Sophie Laurent", 187_500, "Payé", "success"],
    ["Karim Benali", 96_000, "Payé", "success"],
    ["Julie Perrin", 108_500, "Programmé", "info"],
  ];
  return (
    <Visual label="Relevé mensuel des commissions versées aux apporteurs">
      <Card className="overflow-hidden">
        <div className="border-border flex items-center justify-between border-b px-5 py-4">
          <div>
            <p className="text-fg font-semibold">Commissions de novembre 2026</p>
            <p className="text-fg-muted text-sm">Prélèvement SEPA unique le 5 décembre</p>
          </div>
          <span className="bg-surface-muted text-fg-subtle flex size-10 items-center justify-center rounded-full">
            <Landmark className="size-5" />
          </span>
        </div>
        <ul className="divide-border divide-y">
          {rows.map(([name, amount, status, tone]) => (
            <li key={name} className="flex items-center gap-3 px-5 py-3">
              <Avatar name={name} size="sm" />
              <span className="text-fg flex-1 text-sm font-medium">{name}</span>
              <span className="tabular text-fg text-sm">{eur(amount)}</span>
              <Badge tone={tone} dot>
                {status}
              </Badge>
            </li>
          ))}
        </ul>
        <div className="bg-surface-muted/60 flex items-center justify-between px-5 py-3">
          <span className="text-fg-muted text-sm">Total versé</span>
          <span className="tabular text-fg font-semibold">{eur(392_000)}</span>
        </div>
      </Card>
    </Visual>
  );
}

function PartnerVisual() {
  return (
    <Visual
      label="Espace apporteur mobile avec notification en temps réel"
      className="relative flex justify-center py-6"
    >
      <Phone>
        <PartnerScreen />
      </Phone>
      <NotificationCard className="absolute right-0 bottom-0 hidden sm:flex" />
    </Visual>
  );
}

function AnalyticsVisual() {
  const months = [38, 52, 44, 61, 58, 72, 66, 80, 74, 88, 92, 100];
  return (
    <Visual label="Statistiques du réseau d'apporteurs : chiffre d'affaires signé et conversion">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="CA signé (12 mois)" value={eur(48_200_000)} hint="+24 % sur un an" />
          <StatCard label="Part du CA reversée" value="8,1 %" hint="Commissions / CA signé" />
        </div>
        <Card className="p-5">
          <p className="text-fg text-sm font-semibold">CA signé par mois</p>
          <div className="mt-4 flex h-32 items-end gap-1.5">
            {months.map((height, index) => (
              <span
                key={index}
                style={{ height: `${height}%` }}
                className={cn(
                  "flex-1 rounded-t-[4px]",
                  index === months.length - 1 ? "bg-brand" : "bg-brand/25",
                )}
              />
            ))}
          </div>
        </Card>
      </div>
    </Visual>
  );
}

const VISUALS: Record<MockupKind, () => ReactNode> = {
  pipeline: PipelineVisual,
  tiers: TiersVisual,
  contract: ContractVisual,
  payments: PaymentsVisual,
  partner: PartnerVisual,
  analytics: AnalyticsVisual,
};

export function FeatureVisual({ kind }: { kind: MockupKind }) {
  const Component = VISUALS[kind];
  return <Component />;
}

export { DealsTable, NotificationCard };
