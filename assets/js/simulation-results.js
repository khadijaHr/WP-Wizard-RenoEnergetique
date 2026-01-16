import { processEnergyData } from './wp-api.js';

document.addEventListener('DOMContentLoaded', function () {
    const params = JSON.parse(localStorage.getItem("params"));
    if (params) {
        processEnergyData(params)
            .then(result => {
                const currentData = result.current;
                const selectedWork = result.selectedWork;
                const grant = selectedWork.maPrimeRenov + selectedWork.primeCEE;

                // Construction des lignes du tableau
                const tableRows = `

                    <tr class="styled-title">
                        <td>Couts des travaux</td>
                        <td class="styled-value">0 €</td>
                        <td class="styled-value">${(selectedWork.cost).toFixed(2)} €</td>
                    </tr>

                    <tr class="styled-title">
                        <td>Subvention</td>
                        <td class="styled-value">0 €</td>
                        <td class="styled-value">${grant.toFixed(2)} €</td>
                    </tr>                   

                    <tr class="styled-title">
                        <td>Classification</td>
                        <td class="styled-value">${currentData.consumption.rating}</td>
                        <td class="styled-value">${selectedWork.consumption.rating}</td>
                    </tr>

                    <tr class="styled-title">
                        <td>Dépenses Energétiques sur 20 ans</td>
                        <td class="styled-value">${(currentData.costForecast.yearlyCost.twentyYears).toFixed(2)} €</td>
                        <td class="styled-value">${(selectedWork.costForecast.yearlyCost.twentyYears).toFixed(2)} €</td>
                    </tr>                    
                `;

                // Affichage des données dans un tableau HTML
                document.getElementById('simulationResult').innerHTML = `
                    <table border="1" cellspacing="0" cellpadding="5">
                        <thead>
                            <tr>
                                <th class="table_header">Votre Simulation</th>
                                <th class="table_title"><span>Sans Travaux</span></th>
                                <th class="table_title"><span>Avec Travaux</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tableRows}
                        </tbody>
                    </table>
                `;

                // Calcul des économies et affichage sous forme de texte en dessous du tableau
                const moneySavings = (currentData.costForecast.yearlyCost.twentyYears - (selectedWork.cost + selectedWork.costForecast.yearlyCost.twentyYears - grant)) / 240;
                const kWhSavings = (currentData.consumption.yearlyKW - selectedWork.consumption.yearlyKW) / 12;

                document.getElementById('simulationResult').innerHTML += `
                    <p class="simulation_result">Vous pouvez économiser jusqu'à: <b>${Math.round(moneySavings)} €/mois - ${Math.round(kWhSavings)} kWh/mois</b></p>
                `;
            })
            .catch(error => {                
                window.location.href = "/questionnaire";
                console.error('Erreur lors du traitement des données:', error);                
                document.getElementById('simulationResult').textContent = 'Erreur lors du traitement des données';
            });
    }
    else {        
        window.location.href = "/questionnaire";
    }
});
