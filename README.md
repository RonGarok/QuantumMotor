# Aether Lab

**Aether Lab** est un laboratoire web interactif de physique et d'informatique quantiques. Il fonctionne directement dans un navigateur moderne, sans serveur applicatif.

> Les calculs sont des simulations numériques exécutées sur un ordinateur classique. Aether Lab ne pilote pas de matériel quantique réel.

## Démarrer

Le projet est statique :

1. Ouvrir `index.html` dans un navigateur moderne, ou servir le dossier avec un serveur HTTP local.
2. Une connexion Internet est nécessaire pour charger Three.js depuis jsDelivr et les polices Google Fonts.
3. Pour publier avec GitHub Pages : **Settings → Pages → Deploy from a branch → main / root**.

Un serveur local simple peut être lancé avec :

```bash
python -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## Modules

### Physique quantique

Le simulateur résout l'équation de Schrödinger dépendante du temps en une dimension :

```
i ℏ ∂ψ/∂t = [−ℏ²/(2m) ∂²/∂x² + V(x)] ψ
```

- Unités réduites : ℏ = m = 1.
- Discrétisation spatiale uniforme et intégration temporelle Crank–Nicolson.
- Résolution du système tridiagonal complexe par l'algorithme de Thomas.
- Paquet gaussien, état fondamental et premier état excité (préparations initiales).
- Potentiels libre, harmonique, barrière, puits fini approché et double puits.
- Visualisation 3D de la densité de probabilité, avec coloration liée à la phase.

Le domaine spatial est fini et les bords sont fixés à zéro. Le choix « Infinite well » est donc une approximation numérique par potentiel extérieur élevé, pas une condition de Dirichlet analytique exacte sur un intervalle.

### Informatique quantique

Simulateur de vecteur d'état complexe avec jusqu'à 8 qubits dans l'interface :

- Portes H, X, Y, Z, S, T, RX, RY et RZ (rotations paramétrées à π/2).
- Portes contrôlées CNOT, CZ et SWAP.
- Application des portes et calcul des amplitudes complexes.
- Probabilités de mesure et échantillonnage Monte-Carlo (100 à 10 000 shots).
- Circuits prédéfinis Bell, GHZ et superposition.
- Analyse de matrice densité réduite, pureté, entropie de von Neumann et vecteur de Bloch réduit.
- Déphasage simplifié appliqué à la cohérence du qubit réduit.
- Démonstration de Grover à 2 qubits avec oracle et diffusion.
- Import / export JSON des circuits.
- Circuit modifiable : cliquer sur un fil pour choisir le qubit, ajouter une porte via la palette, cliquer sur une porte pour la retirer.

Convention : le qubit q0 correspond au bit de poids faible de l'index du vecteur d'état. Les portes à deux qubits utilisent le qubit suivant comme cible.

### Laboratoire 3D

- Sphère de Bloch interactive (rotation souris, zoom molette).
- États |0⟩, |1⟩, |+⟩, |−⟩, |+i⟩ et |−i⟩.
- Réglage des angles polaire θ et azimutale φ.
- Vecteur d'état et coordonnées calculés depuis les amplitudes.

### Mécanique classique

- Simulateur de projectile en deux dimensions.
- Intégration temporelle Runge–Kutta d'ordre 4 (RK4).
- Gravité réglable, vitesse initiale, angle de lancement et masse.
- Traînée aérodynamique quadratique simplifiée avec densité d'air constante.
- Calcul de la portée, de la hauteur maximale, du temps de vol et de la vitesse à l'impact.

Le modèle suppose un projectile ponctuel, une section efficace fixe, aucun vent et aucune portance. Ce n'est pas un simulateur CFD ni un modèle balistique complet.

### Atomes, ions et particules

- Catalogue des 118 symboles chimiques.
- Calcul du nombre de protons et du nombre d'électrons selon la charge ionique choisie.
- Schéma pédagogique des couches électroniques, basé sur un remplissage orbital simplifié.
- Fiche de référence pour les six quarks, six leptons, bosons photon, gluon, W, Z et Higgs.
- Graviton affiché séparément comme particule hypothétique, non détectée.
- Exemples de composition en quarks du proton, neutron et pion chargé.
- Présentation des quatre interactions fondamentales.

Les couches affichées ne sont pas des orbites réelles et ne remplacent pas les orbitales quantiques. Les noms complets des éléments lourds ne sont pas encore tous renseignés dans le catalogue. Les masses des particules sont arrondies ; les masses des neutrinos ne sont pas indiquées comme des valeurs exactes.

Compléments de mécanique classique :
- Oscillateur harmonique amorti masse-ressort, intégration RK4 et période propre.
- Dynamique orbitale gravitationnelle à deux corps avec intégrateur de Verlet et énergie spécifique.

L'oscillateur utilise un ressort linéaire et un amortissement visqueux. Le calcul orbital traite un corps test autour d'un centre fixe avec un paramètre gravitationnel réglable ; il ne modélise pas les perturbations multi-corps.

## Architecture

| Fichier | Rôle |
|---|---|
| `index.html` | Structure et vues de l'application |
| `styles.css` | Design responsive et thème sombre |
| `app.js` | Calculs quantiques, intégrateur physique, UI et rendu Three.js |

Technologies : JavaScript ES modules, Three.js, WebGL, HTML et CSS.

## Limites et précision

- La simulation de vecteur d'état utilise une mémoire en O(2ⁿ) et un coût de calcul exponentiel selon le nombre de qubits.
- Les circuits sont idéaux : pas encore de bruit, de décohérence, de mitigation d'erreur ni de modèle matériel.
- Le simulateur quantique est un modèle 1D non relativiste, à une seule particule, sans spin. La mécanique classique est limitée au projectile 2D décrit plus haut.
- La visualisation 3D est une représentation graphique des données calculées ; elle n'est pas une image littérale d'une particule.
- Les résultats numériques dépendent de la discrétisation et des paramètres choisis. Ils ne remplacent pas une validation scientifique indépendante.

## Feuille de route

- [x] Interface laboratoire responsive
- [x] Évolution 1D de Schrödinger (Crank–Nicolson)
- [x] Simulateur de circuits à vecteur d'état
- [x] Mesures et histogrammes de résultats
- [x] Sphère de Bloch 3D
- [x] Simulateur de projectile classique RK4
- [x] Catalogue des 118 éléments et calculateur d’ions
- [x] Explorateur des particules du Modèle standard et des interactions
- [ ] Tests numériques automatisés (conservation de norme, matrices unitaires, états de Bell)
- [x] Matrice densité réduite d’un qubit et indicateurs de mélange
- [ ] États mixtes complets et simulation générale de matrices densité
- [ ] Modèles de bruit et décohérence
- [x] Démonstration guidée de Grover à 2 qubits
- [ ] Bibliothèque d’algorithmes quantiques supplémentaires
- [ ] Potentiels 2D et visualisation de fonctions d'onde avancées
- [x] Export / import JSON de circuits

## Licence

Aucune licence open source n'est déclarée pour le moment. Tous droits réservés par défaut tant qu'une licence n'est pas ajoutée au dépôt.


## Aether Lab 0.3 — optique et chimie
- Optique : spectre visible, énergie des photons avec E = hc/λ, réfraction de Snell-Descartes et lentille mince.
- Molécules : modèles schématiques de H₂O, CO₂, CH₄, NH₃, O₂, éthanol, glucose et NaCl.
- Réactions : bibliothèque d'équations équilibrées avec comptage des atomes avant/après.
- Interface : identité Aether Lab, thème clair, navigation mobile horizontale et accès direct aux modules.
Les schémas sont pédagogiques. Les réactions proposées sont prédéfinies ; l'application n'équilibre pas automatiquement toute équation arbitraire.
