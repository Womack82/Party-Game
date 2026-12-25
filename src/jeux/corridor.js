// Corridor : les règles sont dans un fichier partagé avec le téléphone.
import { creer, jouer, resultat, abandonner } from '../../public/js/regles/corridor.js';
export default { id: 'corridor', nom: 'Corridor', joueurs: 2, formats: [2, 4], creer, jouer, resultat, abandonner };
