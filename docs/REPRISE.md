# Reprendre NetForge sur un autre PC

La phase 18 couvre la livraison et l’accessibilité. Le suivi contient le bilan des validations et la feuille de route indique la couverture et les limites. L’audit du 28 novembre est un état historique antérieur à la livraison.

- [Règles de développement](../AGENTS.md)
- [Suivi et résultats](PROGRESS.md)
- [Feuille de route](ROADMAP.md)
- [Décisions d’architecture](DECISIONS.md)
- [Audit du 28 novembre 2026](audit-plan-avancement.md)

## Démarrer sous Windows

Installe Git, Node.js 26 et pnpm 12.18.0. Clone dans un chemin court, par exemple `C:\dev\NetForge`, pour PostgreSQL embarqué.

```powershell
npm.cmd install -g pnpm@12.18.0
git clone https://github.com/raphaelmounirpro-creator/NetForge.git C:\dev\NetForge
Set-Location C:\dev\NetForge
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev:web
```

Ouvre `http://localhost:5173`. Pour les comptes, les classes et les évaluations, copie `apps/api/.env.example` vers `apps/api/.env`, démarre `pnpm.cmd db:local` et `pnpm.cmd mail:local` dans deux terminaux, puis exécute `pnpm.cmd db:migrate` et `pnpm.cmd dev` dans un troisième. Arrête le serveur `dev:web` avant de lancer la pile complète. Voir le [README](../README.md) pour les variantes et les commandes de test.

## Récupérer les données de travail

- **Projets du navigateur**. Sur l’ancien PC, exporte les projets en `.nfg.json` depuis NetForge. Transfère les fichiers en privé, puis importe-les sur le nouveau PC. Le stockage local du navigateur est propre à l’appareil et à l’origine du site.
- **Compte en ligne**. Connecte-toi sur la même instance pour retrouver les projets de ce compte. Les comptes et projets d’une pile de développement locale sont dans sa base PostgreSQL. Pour reprendre ces données sur un autre PC, utilise une sauvegarde logique PostgreSQL, transférée en privé et restaurée dans une base de développement dédiée. Sur une installation neuve, `db:migrate` prépare une base vide.
- **Configuration de développement**. Recrée le `.env` depuis l’exemple. Pour une configuration personnalisée, récupère tes réglages et secrets depuis leur emplacement sécurisé.
- **Exports et preuves locales**. Transfère en privé les PDF et autres exports que tu veux conserver. Le PDF de schémas du 27 novembre se trouve dans `output/pdf/` sur le poste d’origine.

Pour vérifier la reprise, ouvre le laboratoire, importe un projet et lance une simulation. Pour reprendre le développement, lance `pnpm.cmd check`. Pour les parcours Playwright avec Edge, définis `$env:PLAYWRIGHT_CHANNEL = 'msedge'` avant les commandes de test du README.
