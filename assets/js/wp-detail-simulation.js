import { processEnergyData } from './wp-api.js'; // Assurez-vous que le chemin vers api.js est correct

export function roundToNearestHundred(num) {
    return Math.round(num / 100) * 100;
}

document.addEventListener("DOMContentLoaded", () => {
    // Récupérer les données stockées dans localStorage
    const params = localStorage.getItem("params");
    if (!params) {
        console.error("Aucune donnée trouvée dans localStorage.");
        window.location.href = "/questionnaire";
        document.getElementById("table1").innerHTML = `<tr><td colspan="4">Données manquantes. Veuillez effectuer une simulation.</td></tr>`;
        return;
    }

    const data = JSON.parse(params);

    const imageBaseUrl = pluginData.imageBaseUrl;
    console.log("pluginData:", typeof pluginData !== "undefined" ? pluginData : "Non défini");

    // Correspondance entre type de travaux et images
    const workTypeImages = {
        "Chauffage": "chauffage.svg",
        "Isolation des fenêtres": "isolation_fenetre.svg",
        "Isolation du sol": "isolation_sol.svg",
        "Toiture": "toiture.svg",
        "Isolation des murs par l'extérieur": "murs_exterieur.svg",
        "Isolation des murs par l'intérieur": "murs_interieur.svg"
    };

    // Appeler la fonction processEnergyData avec les données récupérées
    processEnergyData(data)
        .then(result => {
            const currentData = result.current;
            const selectedWork = result.selectedWork;
            const grant = selectedWork.maPrimeRenov + selectedWork.primeCEE;
            const subvMatrix = selectedWork.primePerWork;

            if (!subvMatrix || subvMatrix.length === 0) {
                console.warn("Aucune subvention disponible.");
                document.getElementById("table1").innerHTML = `<tr><td colspan="4">Aucune donnée de subvention trouvée.</td></tr>`;
                return;
            }

            // Construire les lignes du tableau
            // const tableRows = subvMatrix.map(item => `               
            //     <tr>
            //         <td>${item.typeOfWork}</td>
            //         <td>${item.costOfWork.toFixed(2)}</td>
            //         <td>${item.aidForWork.toFixed(2)}</td>                    
            //     </tr>
            // `).join("");

            const tableRows = subvMatrix.map(item => {
                const imageSrc = workTypeImages[item.typeOfWork] 
                    ? `${imageBaseUrl}${workTypeImages[item.typeOfWork]}` 
                    : `${imageBaseUrl}default.png`;

                return `               
                    <tr>
                        <td>
                            <div class="image-container"><img src="${imageSrc}" alt="${item.typeOfWork}" width="50">${item.typeOfWork}</div>
                        </td>
                        <td>${item.costOfWork.toFixed(2)}</td>
                        <td>${item.aidForWork.toFixed(2)}</td>                    
                    </tr>
                `;
            }).join("");

            document.getElementById("table1").innerHTML = tableRows;

            // Calcul des économies financières et énergétiques
            const moneySavings = (currentData.costForecast.yearlyCost.twentyYears - (selectedWork.cost + selectedWork.costForecast.yearlyCost.twentyYears - grant)) / 240;
            const kWhSavings = (currentData.consumption.yearlyKW - selectedWork.consumption.yearlyKW) / 12;

            const savingsElement = document.getElementById("savings");
            const savingsLabelElement = document.getElementById("savingsLabel");

            if (moneySavings > 0 || kWhSavings > 0) {
                let savingsText = "";

                if (moneySavings > 0) savingsText += `${Math.round(moneySavings)} €/mois`;
                if (kWhSavings > 0) {
                    if (savingsText) savingsText += " - ";
                    savingsText += `${Math.round(kWhSavings)} KW/mois`;
                }

                savingsElement.textContent = savingsText;
                // savingsLabelElement.style.display = "block";
                // savingsElement.style.display = "block";
            }

            // Afficher la classe énergétique cible
            document.getElementById("classeEnergetiqueCible").textContent = selectedWork.consumption.rating;
            document.getElementById("classeEnergetiqueCibleLabel").style.display = "block";
        })
        .catch(error => {
            console.error("Erreur lors du traitement des données :", error);
            window.location.href = "/questionnaire";
            document.getElementById("table1").innerHTML = `<tr><td colspan="4">Erreur lors du traitement des données. Veuillez réessayer.</td></tr>`;
        });
});
