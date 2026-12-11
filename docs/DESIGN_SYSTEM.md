# Design system

Tokens centralisés dans `@reffo/design-tokens/tokens.css` (`@theme` Tailwind 4 : chaque token est une variable CSS
et une classe utilitaire). Miroir JS dans `@reffo/design-tokens` pour les graphiques et e-mails.

## Couleurs et contraste (WCAG 2.2 AA)

| Token                    | Valeur            | Usage                                                                                          |
| ------------------------ | ----------------- | ---------------------------------------------------------------------------------------------- |
| `brand`                  | #FF3F5E           | Logo, accents, anneau de focus, grands titres. 3,4:1 sur blanc : jamais pour du texte courant. |
| `primary`                | #D41F45           | Boutons pleins (5,15:1 avec texte blanc). Survol #B8183A.                                      |
| `primary-fg-soft`        | #CC1F43           | Texte rouge sur fond clair (5,5:1).                                                            |
| `primary-soft`           | #FFF0F3           | Fonds d'état actif.                                                                            |
| `background` / `surface` | #F8F9FC / #FFFFFF | Fond d'application / cartes.                                                                   |
| `fg`                     | #141625           | Texte principal.                                                                               |
| `fg-muted`               | #646979           | Texte secondaire (5,2:1). Remplace #73788A, insuffisant (4,2:1).                               |
| `fg-subtle`              | #73788A           | Icônes, placeholders, éléments non essentiels.                                                 |
| `border`                 | #E9EAF0           | Bordures.                                                                                      |
| `success` / `success-fg` | #16A36A / #0F7A50 | Pastilles / texte.                                                                             |
| `warning` / `warning-fg` | #E8A23D / #9A6212 | Pastilles / texte.                                                                             |
| `danger` / `danger-fg`   | #E5484D / #C9333A | Pastilles / texte.                                                                             |

Rayons : `rounded-control` 12 px, `rounded-card` 16 px. Ombres discrètes `shadow-card`, `shadow-raised`,
`shadow-overlay`. Animations de 160 à 220 ms, désactivées si `prefers-reduced-motion`.
Typographie : Geist (paquet `geist`, auto-hébergé), chiffres tabulaires via la classe `tabular`.

## Composants (`@reffo/ui`)

Disponibles : Logo, Button, IconButton, Spinner, Input, Textarea, PasswordInput, Field (libellé, aide, erreur,
attributs ARIA), Label, Checkbox, Select, Card, Badge, Alert, Skeleton, EmptyState, StatCard, StatusIndicator,
Separator, Avatar, Dialog, ConfirmDialog, DropdownMenu, Tooltip, Toaster/toast.

À venir : Combobox, Switch, RadioGroup, DatePicker, Drawer, Tabs, DataTable, Pagination, ChartCard,
CommandPalette, SearchInput, Breadcrumb, BottomNavigation, CurrencyInput, Stepper, Timeline, FileUpload.

Chaque application importe `@reffo/ui/styles.css` et déclare `@source` vers `packages/ui/src`.
