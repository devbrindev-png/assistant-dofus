BUT — Laboratoire de theorycrafting DOFUS

Objectif

Transformer l'appli en un laboratoire de theorycrafting DOFUS : permettre à un joueur de partir de sa classe, puis de choisir au fil de l'eau ce qu'il veut construire (voir un sort, comparer deux voies, monter une équipe), et d'obtenir des réponses calculées, pas des impressions.



La ligne rouge : la meilleure solution n'est pas celle qui a le meilleur personnage individuellement, c'est celle qui maximise l'ensemble de la composition par rapport à l'objectif recherché.



Pour qui

Un joueur générique, pas un personnage en particulier. L'outil doit fonctionner à partir de ce qu'il saisit, pas de ce qu'on sait de lui.



Parcours utilisateur

L'utilisateur arrive avec une classe. À partir de là, il choisit lui-même ce qu'il veut faire — les étapes ne s'enchaînent pas dans un ordre imposé :



Voir les sorts de sa classe et leurs interactions.

Choisir une voie élémentaire et une spécialisation.

comparer plusieurs builds.

Construire sa team et répartir les rôles (plus tard).

Règle d'interface : ne montrer que ce qui a un effet à l'étape où l'utilisateur est. On n'affiche pas 19 stats avant d'avoir expliqué ce qu'elles changent.



Exigences de qualité

Aucun chiffre sans source. Un résultat est soit calculé depuis les données de l'appli, soit marqué hypothèse ou estimation. Jamais présenté comme une mécanique confirmée.

Vérifié > hypothèse > estimation : l'appli distingue toujours ce qu'elle sait de ce qu'elle suppose.

Le même chiffre partout. Un build doit donner le même résultat dans le titre, le deck et le tour de calcul. Pas deux définitions concurrentes.

Thomas et la régression : toute nouveauté passe par un test ; les tests précédents doivent rester verts.

Pas de méta automatique. Un build populaire n'est pas un build bon pour la situation donnée.

Ce que l'appli ne fait pas

Jamais :



Pas de comptes, pas de sauvegarde serveur, pas de synchro multi-appareils. Tout reste chez l'utilisateur.

Pas de PvP, pas d'Astuces, ni de cotes de marché. Le laboratoire porte sur le PvM et la construction de builds.

Pas de génération de stratégies par IA. L'appli calcule et compare ; elle n'invente pas.

Pas de chiffre sans source (voir ci-dessus), aucune hypothèse présentée comme une mécanique confirmée.

Pas maintenant (dans l'objectif, mais plus tard) :



L'optimiseur de stuff complet (« trouve le meilleur stuff ») : attend que les équipements soient branchés.

La team et les synergies : attend que la modélisation d'équipe existe dans les données (DATA).

Le tank comme rôle à part entière : la stat de survie manque encore.

Ordre de travail

L'ordre de la feuille de route est : socle de calcul (A) → un seul indicateur (B) → plafond de lancers (C) → découpage code/affichage (D) → données manquantes sort par sort (E) → équipement → team → synergies.



Règle : rien de ce qui est sous « pas maintenant » ne s'engage avant que le socle soit figé et que les tests soient verts.

