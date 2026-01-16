import { processEnergyData } from './wp-api.js';

document.addEventListener('DOMContentLoaded', function () {
    const params = JSON.parse(localStorage.getItem("params"));
    if (params) {
        processEnergyData(params)
            .then(result => {
                const selectedWork = result.selectedWork;
                const roundedValue = Math.round(selectedWork.costForecast.yearlyCost.twentyYears / 100) * 100;
                                           
                document.getElementById('selectedWork').innerHTML += `
                    <p class="selectedWork"><b>${roundedValue} €</b></p>
                `;
            })
            .catch(error => {
                console.error('Erreur lors du traitement des données:', error);
                document.getElementById('selectedWork').textContent = 'Erreur lors du traitement des données';
            });
    }
});