import { processEnergyData } from './wp-api.js';

document.addEventListener('DOMContentLoaded', function () {
    const params = JSON.parse(localStorage.getItem("params"));
    if (params) {
        processEnergyData(params)
            .then(result => {
                const selectedWork = result.selectedWork;

                // Arrondir le coût à la centaine supérieure
                const roundedCost = Math.round(selectedWork.cost / 100) * 100;
               
                // Affichage des données dans un tableau HTML
                document.getElementById('simulationCost').innerHTML += `
                    <p class="simulationCost"><b>${roundedCost} €</b></p>
                `;
                 
            })
            .catch(error => {
                console.error('Erreur lors du traitement des données:', error);
                document.getElementById('simulationCost').textContent = 'Erreur lors du traitement des données';
            });
    }
});
