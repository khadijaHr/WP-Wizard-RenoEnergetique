import { processEnergyData } from './wp-api.js';

document.addEventListener('DOMContentLoaded', function () {
    const params = JSON.parse(localStorage.getItem("params"));
    if (params) {
        console.log("Params trouvés :", params);
        processEnergyData(params)
            .then(result => {
                console.log("Résultat de processEnergyData :", result);

                const selectedWork = result.selectedWork;
                const currentData = result.current;

                const grant = selectedWork.maPrimeRenov + selectedWork.primeCEE;
                const subvMatrix = selectedWork.primePerWork;

                // Construire les lignes du tableau
                const tableRows = subvMatrix.map(item => `               
                    <tr>
                        <td>${item.typeOfWork}</td>
                        <td>${item.costOfWork.toFixed(2)} €</td>
                        <td>${item.aidForWork.toFixed(2)} €</td>                    
                    </tr>
                `).join("");

                // Génération complète du tableau
                const tableHTML = `
                    <table border="1" cellspacing="0" cellpadding="5" style="border-collapse: collapse; width: 100%; text-align: left;">
                        <tr style="background-color: #c8d0cb; font-weight: bold;">
                            <th style="border: 1px solid #91a197; padding: 8px;">Type de travaux</th>
                            <th style="border: 1px solid #91a197; padding: 8px;">Coût des travaux</th>
                            <th style="border: 1px solid #91a197; padding: 8px;">Subvention</th>
                        </tr>
                        ${subvMatrix.map(item => `               
                            <tr>
                                <td style="border: 1px solid #91a197; padding: 8px;">${item.typeOfWork}</td>
                                <td style="border: 1px solid #91a197; padding: 8px;">${item.costOfWork.toFixed(2)} €</td>
                                <td style="border: 1px solid #91a197; padding: 8px;">${item.aidForWork.toFixed(2)} €</td>                    
                            </tr>
                        `).join("")}
                    </table>
                `;

                // Calcul des économies financières et énergétiques
                const moneySavings = (currentData.costForecast.yearlyCost.twentyYears - (selectedWork.cost + selectedWork.costForecast.yearlyCost.twentyYears - grant)) / 240;
                const kWhSavings = (currentData.consumption.yearlyKW - selectedWork.consumption.yearlyKW) / 12;

                let savingsText = "";

                // Construction de savingsText en fonction des économies
                if (moneySavings > 0) savingsText += `${Math.round(moneySavings)} €/mois`;
                if (kWhSavings > 0) {
                    if (savingsText) savingsText += " - ";
                    savingsText += `${Math.round(kWhSavings)} KW/mois`;
                }

                const detailsSimulation = `
                    
                    <h3>Projection de vos dépenses énergétiques sur 20 ans :</h3>
                    - Sans travaux : ${Math.round(currentData.costForecast.yearlyCost.twentyYears / 100) * 100} €
                    - Avec travaux : ${Math.round(selectedWork.costForecast.yearlyCost.twentyYears / 100) * 100} €
            
                    <h3>Le coût estimé des travaux :</h3> ${Math.round(selectedWork.cost / 100) * 100} €
                    
                    <h3>Détail de votre simulation de travaux :</h3> 
                    ${tableHTML}

                    <h3>Vous pouvez économiser jusqu'à...</h3>
                    ${savingsText ? `Économies estimées : ${savingsText}` : ''}

                    <h3>Et atteindre la classe énergétique :</h3>
                    ${selectedWork.consumption.rating}
                `;
                                
                document.getElementById('simulation_details').value = encodeURIComponent(detailsSimulation);

                console.log("Détails de simulation enregistrés :", detailsSimulation);
            })
            .catch(error => {
                console.error('Erreur lors du traitement des données:', error);
            });
    } else {
        console.error("Aucun paramètre trouvé dans localStorage !");
    }
});

// Empêcher l'envoi si le champ est vide
window.verifierSimulationDetails = function () {
    const detailsField = document.getElementById('simulation_details').value;
    if (!detailsField.trim()) {
        document.getElementById('error_message').style.display = "block";
        return false;
    }
    return true;
};
