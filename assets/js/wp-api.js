// backend/api.js

// export function processEnergyData(data) {
export async function processEnergyData(data) {
    try {
        // Récupérer les valeurs du dictionnaire
        // const currentlHeatBill = parseFloat(data.currentlHeatBill || "0");
        const surface = parseFloat(data.surface);

        // Récupération des valeurs des factures depuis l'objet data
        const elecBill = parseFloat(data.elecBill) || 0;
        const gasBill = parseFloat(data.gasBill) || 0;
        const woodBill = parseFloat(data.woodBill) || 0;
        const fuelBill = parseFloat(data.fuelBill) || 0;

        console.log("Options d'isolation récupérées:", elecBill);

        const floorNumber = parseFloat(data.floorNumber);
            
        // Utilisation de `data.options` pour générer `isolationOptions`
        const isolationOptions = {
            top: Boolean(data.options?.top),
            outWall: Boolean(data.options?.outWall),
            inWall: Boolean(data.options?.inWall),
            ground: Boolean(data.options?.ground),
            window: Boolean(data.options?.window),
            door: Boolean(data.options?.door)
        };
        // Afficher les options pour vérification
        console.log("Options d'isolation récupérées:", isolationOptions);
                
        const heatingSystem = data.heatingSystem;
        console.log("chauffage from source "+ data.heatingSystem);
        const numberOfPersons = parseInt(data.numberOfPersons);
        const yearlyIncome = parseFloat(data.yearlyIncome);
        const zipCode = data.zipCode;
        
        // Appeler la fonction de région pour vérifier si le code postal est en Île-de-France
        const isIleDeFrance = isIleDeFranceFunction(zipCode);
        
        /**
         * Simulation sans travaux
         */
        // identifie la silmulation en se basant sur les couts et le niveau d'isolation de base
        const currentConsumption = classementEnergetique(elecBill, fuelBill, woodBill, gasBill, surface);
        const resultat_projection = projectionCoutEnergie(elecBill, gasBill, fuelBill, woodBill);
        

        /**
         * Simulation avec travaux
         */
        // Calcul du poucentage d'énergie éconnomisé aprés les travaux
        const savings = 1-energySavings(isolationOptions);
        //calcul de la comsommation énergétique 
        const newConsumption = aggregateConsumption(currentConsumption.yearlyKW*savings, surface);
        //calcul du cout de la consommation
        let newYearlyCost = (elecBill+gasBill+fuelBill+woodBill)*savings; // no heating system change  
        if(heatingSystem)newYearlyCost = calculateHeatingCost(heatingSystem, currentConsumption.yearlyKW*savings); //heating system change
        const selectedWorkForecast = energyCostForecast(newYearlyCost);
        //
        console.log("selectedWorkForecast: ", selectedWorkForecast);
        //calcul du cout de la rénovation
        const workCost = calculateRenovationCost(surface, floorNumber, isolationOptions, heatingSystem);
        //calcul du montant de MaPrimRenov de la simukation
        const workTypeAndAreaOrUnits = calculateWorkTypeAndAreaOrMetrics(isolationOptions, heatingSystem, surface, floorNumber);
        const fiscalColor = determineHouseholdColor(yearlyIncome, numberOfPersons, isIleDeFrance);
        const maPrimeRenov = calculateTotalMaPrimeRenov(workTypeAndAreaOrUnits,fiscalColor);
        console.log("Function called, maPrimeRenov: ", maPrimeRenov);
        //calcul de la prime CEE
        const primeCEE = calculateTotalCEEGrants(workTypeAndAreaOrUnits,fiscalColor);
        console.log("Function called, primeCEE: ", primeCEE);
        // //
        const primePerWork= calculateForEachWorkAidGrants(workTypeAndAreaOrUnits,fiscalColor,surface, floorNumber, data.heatingSystem);
        console.log("Function called, primeCEEPerWork: ", primePerWork);

        // Combiner les résultats        
        // const resultat_global = {
        //     current: {
        //         consumption: currentConsumption,
        //         costForecast: resultat_projection,
        //     },
        //     selectedWork:{
        //         consumption: newConsumption,
        //         costForecast: selectedWorkForecast,
        //         cost: workCost,
        //         maPrimeRenov:maPrimeRenov,
        //         primeCEE:primeCEE,
        //         primePerWork:primePerWork
        //     }
        // };

        return new Promise((resolve, reject) => {
            try {
                // Processus de simulation
                const result = {                    
                    current: {
                        consumption: currentConsumption,
                        costForecast: resultat_projection,
                    },
                    selectedWork:{
                        consumption: newConsumption,
                        costForecast: selectedWorkForecast,
                        cost: workCost,
                        maPrimeRenov:maPrimeRenov,
                        primeCEE:primeCEE,
                        primePerWork:primePerWork
                    }
                };
                resolve(result);
            } catch (error) {
                reject(error);
            }
        });
        
        // Retourner un objet JSON
        // return resultat_global;
    } catch (error) {
        throw new Error(`Erreur interne du serveur: ${error.message}`);
    }
}

// Fonction pour calculer le classement énergétique
function classementEnergetique(electricite, fuel, bois, gaz, surface_maison) {
    const prix_electricite = 0.20;   // €/kWh
    const prix_fuel = 1.35 / 10;     // €/kWh
    const prix_bois = 0.04;          // €/kWh
    const prix_gaz = 0.10;           // €/kWh

    const conso_electricite = electricite / prix_electricite;
    const conso_fuel = fuel / prix_fuel;
    const conso_bois = bois / prix_bois;
    const conso_gaz = gaz / prix_gaz;

    const conso_totale = conso_electricite + conso_fuel + conso_bois + conso_gaz;
    return aggregateConsumption(conso_totale, surface_maison);
}

function aggregateConsumption(yearlyKWConsumption, surface) {
    const conso_par_m2 = yearlyKWConsumption / surface;

    let classement;
    if (conso_par_m2 <= 50) {
        classement = 'A';
    } else if (conso_par_m2 <= 90) {
        classement = 'B';
    } else if (conso_par_m2 <= 150) {
        classement = 'C';
    } else if (conso_par_m2 <= 230) {
        classement = 'D';
    } else if (conso_par_m2 <= 330) {
        classement = 'E';
    } else if (conso_par_m2 <= 450) {
        classement = 'F';
    } else {
        classement = 'G';
    }

    return {
        yearlyKW: yearlyKWConsumption,
        yearlyKWPerSquareMeter: Math.round(conso_par_m2),
        rating: classement
    };
}

// Fonction pour calculer les projections de coûts avec inflation
function projectionCoutEnergie(electricite_annuel, gaz_annuel, fuel_annuel, bois_annuel) {
    const yearlyCost = electricite_annuel + gaz_annuel + fuel_annuel + bois_annuel;
    return energyCostForecast(yearlyCost);
}

// Simulation de la fonction de prévision des coûts énergétiques
// function energyCostForecast(yearlyCost) {
//     const inflationRate = 0.02; // Exemple de taux d'inflation de 2%
//     const costOverYears = [yearlyCost];
//     for (let i = 1; i < 10; i++) {
//         yearlyCost *= (1 + inflationRate);
//         costOverYears.push(Math.round(yearlyCost * 100) / 100);
//     }
//     return costOverYears;
// }

function energyCostForecast(yearlyCost, inflation = 0.04){

    function calculInflation(yearlyCost, years, inflation) {
        let cumul = 0;
        let forceastCost = yearlyCost;

        for (let i = 0; i < years; i++) {
            cumul += forceastCost;
            forceastCost += forceastCost * inflation; 
        }
        return cumul;
    }

    const cout_annuel_10_ans = calculInflation(yearlyCost, 10, inflation);
    const cout_annuel_20_ans = calculInflation(yearlyCost, 20, inflation);
    const cout_annuel_30_ans = calculInflation(yearlyCost, 30, inflation);

    return {
        monthlyAverageCost: { 
            "actual": (yearlyCost / 12),
            "tenYears": (cout_annuel_10_ans / 120),
            "twentyYears": (cout_annuel_20_ans / 240),
            "thirtyYears": (cout_annuel_30_ans / 360),
        },
        yearlyCost:{
            "actual": yearlyCost,
            "tenYears": cout_annuel_10_ans,
            "twentyYears": cout_annuel_20_ans,
            "thirtyYears": cout_annuel_30_ans
        }
    };
}

function energySavings(options) {
    // Gains potentiels en fonction des types de travaux
    const gains = {
        comblesToiture: 0.25,        // 20 à 30 % pour l'isolation des combles et toitures
        mursExterieur: 0.20,         // 20 à 25 % pour l'isolation des murs par l'extérieur
        mursInterieur: 0.15,         // 15 à 20 % pour l'isolation des murs par l'intérieur
        planchers: 0.07,             // 7 à 10 % pour l'isolation des planchers bas
        fenetres: 0.10,              // 10 à 15 % pour le remplacement des fenêtres
        portesPontsThermiques: 0.05  // 5 à 10 % pour l'isolation des portes et ponts thermiques
    };

    // Calcul du gain total en fonction des travaux sélectionnés
    let totalSavings = 0;
    if (options.top) totalSavings += gains.comblesToiture;
    if (options.outWall) totalSavings += gains.mursExterieur;
    if (options.inWall) totalSavings += gains.mursInterieur;
    if (options.ground) totalSavings += gains.planchers;
    if (options.window) totalSavings += gains.fenetres;
    if(options.door) totalSavings += gains.portesPontsThermiques;

    // Retourner le pourcentage global de gain énergétique
    return totalSavings;  // en pourcentage
}


// Fonction pour vérifier si le code postal est en Île-de-France
// function isIleDeFranceFunction(zipCode) {
//     const ileDeFranceCodes = ["75", "77", "78", "91", "92", "93", "94", "95"];
//     return ileDeFranceCodes.includes(zipCode.slice(0, 2));
// }


function isIleDeFranceFunction(zipcode) {
    // Convertir en entier, au cas où le code postal est passé sous forme de chaîne
    const zip = parseInt(zipcode, 10);

    // Vérifier si le code postal est dans une des plages de l'Île-de-France
    return (
        (zip >= 75001 && zip <= 75020) || // Paris
        (zip >= 77000 && zip <= 77999) || // Seine-et-Marne
        (zip >= 78000 && zip <= 78999) || // Yvelines
        (zip >= 91000 && zip <= 91999) || // Essonne
        (zip >= 92000 && zip <= 92999) || // Hauts-de-Seine
        (zip >= 93000 && zip <= 93999) || // Seine-Saint-Denis
        (zip >= 94000 && zip <= 94999) || // Val-de-Marne
        (zip >= 95000 && zip <= 95999)    // Val-d'Oise
    );
}


function calculateHeatingCost(heatingSystem, kWhToProduce) {
    
    const heatingPercentage = 0.8; //Heating is almost 80% of the total energy consumption
    const electricityCostPerKWh = 0.2; 

    let heatingCostPerKWh = 0;

    // Define cost per kWh based on the heating system
    switch (heatingSystem) {
        case 'electricRadiators':
            heatingCostPerKWh = 0.18; // Average cost between 0.15 and 0.20 €
            break;
        case 'gasCondensingBoiler':
            heatingCostPerKWh = 0.09; // Average cost between 0.07 and 0.10 €
            break;
        case 'woodBoiler':
            heatingCostPerKWh = 0.05; // Average cost between 0.04 and 0.06 €
            break;
        case 'heatPump':
            heatingCostPerKWh = 0.06; // Average cost between 0.04 and 0.08 €
            break;
        case 'woodInsert':
            heatingCostPerKWh = 0.05; // Average cost between 0.03 and 0.06 €
            break;
        case 'woodStove':
            heatingCostPerKWh = 0.05; // Average cost between 0.03 and 0.06 €
            break;
    }

    // Calculate the total cost. 
   
     let totalCost = kWhToProduce * ( heatingPercentage * heatingCostPerKWh + (1- heatingPercentage)*electricityCostPerKWh);
    
    return totalCost;
}

function calculateRenovationCost(totalSurface, numberOfFloors, isolationOptions, heatingSystem) {
    // Fixed costs
    const roofInsulationCost = 65;           // €/m²
    const windowInsulationCost = 750;        // € per window
    const interiorWallInsulationCost = 60;   // €/m² (height of interior walls: 2.5 m)
    const exteriorWallInsulationCost = 120;  // €/m² (height of exterior walls: 3 m)
    const floorInsulationCost = 45;          // €/m²
    const heatingCost = 5000;                // € (fixed)

    // Calculating the surface area of interior and exterior walls based on their heights
    const interiorWallHeight = 2.5;          // m
    const exteriorWallHeight = 3;            // m

    // Calculations
    
    const interiorWallSurface = calculteWallSurface(totalSurface, numberOfFloors, false);
    const exteriorWallSurface = calculteWallSurface(totalSurface, numberOfFloors, true);

    // Costs of various renovation tasks
    const totalRoofCost = totalSurface * roofInsulationCost;

    const numberOfWindows = calculateNberOfWindows(totalSurface); 
    const totalWindowCost = numberOfWindows * windowInsulationCost;

    const totalInteriorWallCost = interiorWallSurface * interiorWallInsulationCost;

    const totalExteriorWallCost = exteriorWallSurface * exteriorWallInsulationCost;

    const totalFloorCost = totalSurface * floorInsulationCost;

    // Total cost of renovations
    let totalRenovationCost = 0;
    if(isolationOptions.top)
        totalRenovationCost += totalRoofCost; 
    if(isolationOptions.outWall)
        totalRenovationCost += totalExteriorWallCost;
    if(isolationOptions.inWall)
        totalRenovationCost += totalInteriorWallCost;
    if(isolationOptions.ground)
        totalRenovationCost += totalFloorCost;
    if(isolationOptions.window)
        totalRenovationCost += totalWindowCost;
    
    totalRenovationCost += calculateHeatingRenovationCost(heatingSystem)
                             
    return totalRenovationCost;
}






function calculateRenovationCostForWorkType(totalSurface, numberOfFloors, workType, heatingSystem) {
    // Fixed costs
    const roofInsulationCost = 65;           // €/m²
    const windowInsulationCost = 750;        // € per window
    const interiorWallInsulationCost = 60;   // €/m² (height of interior walls: 2.5 m)
    const exteriorWallInsulationCost = 120;  // €/m² (height of exterior walls: 3 m)
    const floorInsulationCost = 45;          // €/m²
    const heatingCost = 5000;                // € (fixed)

    // Calculating the surface area of interior and exterior walls based on their heights
    const interiorWallHeight = 2.5;          // m
    const exteriorWallHeight = 3;            // m

    // Calculations
    
    const interiorWallSurface = calculteWallSurface(totalSurface, numberOfFloors, false);
    const exteriorWallSurface = calculteWallSurface(totalSurface, numberOfFloors, true);

    // Costs of various renovation tasks
    const totalRoofCost = totalSurface * roofInsulationCost;

    const numberOfWindows = calculateNberOfWindows(totalSurface); 
    const totalWindowCost = numberOfWindows * windowInsulationCost;

    const totalInteriorWallCost = interiorWallSurface * interiorWallInsulationCost;

    const totalExteriorWallCost = exteriorWallSurface * exteriorWallInsulationCost;

    const totalFloorCost = totalSurface * floorInsulationCost;

    // Total cost of renovations
    let renovationCost = 0;
    console.log("Le type de travaux choisi : "+workType)
    if(workType=='Toiture')
        renovationCost = totalRoofCost; 
    if(workType=='Isolation des murs par l\'extérieur')
        renovationCost = totalExteriorWallCost;
    if(workType=='Isolation des murs par l\'intérieur')
        renovationCost = totalInteriorWallCost;
    if(workType=='Isolation du sol')
        renovationCost = totalFloorCost;
    if(workType=='Isolation des fenêtres')
        renovationCost = totalWindowCost;
    if(workType=='Chauffage') {
        console.log("Type de chauffage choisi zz: "+heatingSystem);
        renovationCost = calculateHeatingRenovationCost(heatingSystem);
    }                       
    return renovationCost;
}

function calculateHeatingRenovationCost(heatingSystem){
    let renovationCost = 0;
    console.log("Le type de chauffage : "+heatingSystem);
    switch (heatingSystem) {
        case 'electricRadiators':
            renovationCost += 5000; // Average cost between 0.15 and 0.20 €
            break;
        case 'gasCondensingBoiler':
            renovationCost += 5000; // Average cost between 0.07 and 0.10 €
            break;
        case 'woodBoiler':
            renovationCost += 5000; // Average cost between 0.04 and 0.06 €
            break;
        case 'heatPump':
            renovationCost += 10000; // Average cost between 0.04 and 0.08 €
            break;
        case 'woodInsert':
            renovationCost += 5000; // Average cost between 0.03 and 0.06 €
            break;
        case 'woodStove':
            renovationCost += 5000; // Average cost between 0.03 and 0.06 €
            break;
    }
    return renovationCost;
}

function calculateNberOfWindows(floorSurface){
     return Math.round(floorSurface/15);
}

function calculteWallSurface (floorSurface, numberOfFloors, isOutside){
    const interiorWallHeight = 2.5;
    const exteriorWallHeight = 3;
    const perimeter = calculatePerimeterFromSurface(floorSurface);

    if (isOutside)
    return perimeter * interiorWallHeight * numberOfFloors*0.8;

    return perimeter * exteriorWallHeight * numberOfFloors*0.8;
}

function calculatePerimeterFromSurface(surface) {
    return smallestPerimeter(surface);
}

function smallestPerimeter(surface) {
    // Trouver la racine carrée de la surface (approximation d'un carré)
    let sideA = Math.floor(Math.sqrt(surface));
    let sideB;

    // Si la surface n'est pas un carré parfait, ajuster sideB
    while (surface % sideA !== 0) {
        sideA--;
    }

    // Calcul de l'autre côté du rectangle
    sideB = surface / sideA;

    // Calcul du périmètre minimal
    let perimeter = 2 * (sideA + sideB);

    return perimeter;
}

function determineHouseholdColor(annualIncome, householdSize, isIleDeFrance) {
    let color;

    // Fonction pour calculer le seuil additionnel par personne en plus de 5
    function additionalThreshold(baseAmount) {
        return baseAmount + (householdSize - 5) * 4214; // 4214 € par personne supplémentaire
    }

    if (isIleDeFrance) {
        // Seuils Île-de-France
        if (householdSize == 1) {
            if (annualIncome <= 23774) color = 'blue';
            else if (annualIncome <= 29148) color = 'yellow';
            else if (annualIncome <= 38184) color = 'violet';
            else color = 'pink';
        } else if (householdSize == 2) {
            if (annualIncome <= 34411) color = 'blue';
            else if (annualIncome <= 42848) color = 'yellow';
            else if (annualIncome <= 56130) color = 'violet';
            else color = 'pink';
        } else if (householdSize == 3) {
            if (annualIncome <= 41580) color = 'blue';
            else if (annualIncome <= 51592) color = 'yellow';
            else if (annualIncome <= 67585) color = 'violet';
            else color = 'pink';
        } else if (householdSize == 4) {
            if (annualIncome <= 48742) color = 'blue';
            else if (annualIncome <= 60336) color = 'yellow';
            else if (annualIncome <= 79041) color = 'violet';
            else color = 'pink';
        } else if (householdSize == 5) {
            if (annualIncome <= 55915) color = 'blue';
            else if (annualIncome <= 69081) color = 'yellow';
            else if (annualIncome <= 90496) color = 'violet';
            else color = 'pink';
        } else if (householdSize > 5) {
            if (annualIncome <= additionalThreshold(59026)) color = 'blue';
            else if (annualIncome <= additionalThreshold(90560)) color = 'yellow';
            else if (annualIncome <= additionalThreshold(117276)) color = 'violet';
            else color = 'pink';
        }
    } else {
        // Seuils hors Île-de-France
        if (householdSize == 1) {
            if (annualIncome <= 20805) color = 'blue';
            else if (annualIncome <= 25068) color = 'yellow';
            else if (annualIncome <= 29148) color = 'violet';
            else color = 'pink';
        } else if (householdSize == 2) {
            if (annualIncome <= 30427) color = 'blue';
            else if (annualIncome <= 36792) color = 'yellow';
            else if (annualIncome <= 42848) color = 'violet';
            else color = 'pink';
        } else if (householdSize == 3) {
            if (annualIncome <= 36591) color = 'blue';
            else if (annualIncome <= 44188) color = 'yellow';
            else if (annualIncome <= 51592) color = 'violet';
            else color = 'pink';
        } else if (householdSize == 4) {
            if (annualIncome <= 42748) color = 'blue';
            else if (annualIncome <= 51597) color = 'yellow';
            else if (annualIncome <= 60336) color = 'violet';
            else color = 'pink';
        } else if (householdSize == 5) {
            if (annualIncome <= 48930) color = 'blue';
            else if (annualIncome <= 59026) color = 'yellow';
            else if (annualIncome <= 69081) color = 'violet';
            else color = 'pink';
        } else if (householdSize > 5) {
            if (annualIncome <= additionalThreshold(49695)) color = 'blue';
            else if (annualIncome <= additionalThreshold(73110)) color = 'yellow';
            else if (annualIncome <= additionalThreshold(90652)) color = 'violet';
            else color = 'pink';
        }
    }
    console.log('determineHouseholdColor', color);
    return color;
}

function calculateWorkTypeAndAreaOrMetrics(isolationOptions, heatingSystem, surface, floorNumber ){
    const items = [];
    if(isolationOptions.top){
        items.push({work:'Toiture', areasOrMetrics:surface});
    }
    if(isolationOptions.outWall)
        items.push({work:'Isolation des murs par l\'extérieur', areasOrMetrics:calculteWallSurface(surface, floorNumber,true)});
    if(isolationOptions.inWall)
        items.push({work:'Isolation des murs par l\'intérieur', areasOrMetrics:calculteWallSurface(surface, floorNumber,false)});
    if(isolationOptions.ground)
        items.push({work:'Isolation du sol', areasOrMetrics:surface});
    if(isolationOptions.window)
        items.push({work:'Isolation des fenêtres', areasOrMetrics:calculateNberOfWindows(surface)});
    if(heatingSystem)
        items.push({work:'Chauffage', areasOrMetrics: calculateHeatingRenovationCost(heatingSystem)});
    console.log('calculateWorkTypeAndAreaOrMetrics: ', items);
    return items;
}

function calculateMaPrimeRenov(workType, category, areaOrUnits) {
    let aid = 0;
    console.log('calculateMaPrimeRenov - category',category);
    console.log('calculateMaPrimeRenov - workType',workType);
    console.log('calculateMaPrimeRenov - area',areaOrUnits);
    switch (workType) {
        case 'Toiture':
            if (category === 'blue') aid = areaOrUnits * 100;
            else if (category === 'yellow') aid = areaOrUnits * 75;
            else if (category === 'violet') aid = areaOrUnits * 60;
            else aid = 0; // Rose: No aid
            break;
            
        case 'Isolation des fenêtres':
            if (category === 'blue') aid = areaOrUnits * 100;
            else if (category === 'yellow') aid = areaOrUnits * 80;
            else if (category === 'violet') aid = areaOrUnits * 40;
            else aid = 0;
            break;

        case 'Isolation des murs par l\'extérieur':
            if (category === 'blue') aid = areaOrUnits * 100;
            else if (category === 'yellow') aid = areaOrUnits * 75;
            else if (category === 'violet') aid = areaOrUnits * 60;
            else aid = 0;
            break;

        case 'Isolation des murs par l\'intérieur':
            if (category === 'blue') aid = areaOrUnits * 100;
            else if (category === 'yellow') aid = areaOrUnits * 75;
            else if (category === 'violet') aid = areaOrUnits * 60;
            else aid = 0;
            break;

        case 'Isolation du sol':
            if (category === 'blue') aid = areaOrUnits * 75;
            else if (category === 'yellow') aid = areaOrUnits * 60;
            else if (category === 'violet') aid = areaOrUnits * 40;
            else aid = 0;
            break;

        case 'Chauffage':
            if (category === 'blue') aid = Math.min(10000, areaOrUnits); // cap at 10,000 €
            else if (category === 'yellow') aid = Math.min(8000, areaOrUnits);
            else if (category === 'violet') aid = Math.min(4000, areaOrUnits);
            else aid = 0;
            break;
        default:
            aid = 0; // Unknown work type
    }

    return aid;
}

function calculateTotalMaPrimeRenov(workTypesAndAreasOrUnits, category) {
    let totalAid = 0;

    // Parcourir chaque type de travaux et calculer l'aide correspondante
    for (let i = 0; i < workTypesAndAreasOrUnits.length; i++) {
        let aidForWork = calculateMaPrimeRenov(workTypesAndAreasOrUnits[i].work, category, workTypesAndAreasOrUnits[i].areasOrMetrics);
        totalAid += aidForWork;
    }
    console.log('calculateTotalMaPrimeRenov', totalAid);
    return totalAid;
}

function calculateTotalCEEGrants(workTypesAndAreasOrUnits, category) {
    let totalAid = 0;

    // Parcourir chaque type de travaux et calculer l'aide correspondante
    for (let i = 0; i < workTypesAndAreasOrUnits.length; i++) {
        let aidForWork = calculateCEEGrants(workTypesAndAreasOrUnits[i].work, category, workTypesAndAreasOrUnits[i].areasOrMetrics);
        totalAid += aidForWork;
    }
    console.log('calculateTotalMaPrimeRenov', totalAid);
    return totalAid;
}
// Zakaria
function calculateForEachWorkAidGrants(workTypesAndAreasOrUnits, category, surface, floorNumber, heatingSystem) {
    console.log('calculateForEachWorkAidGrantsIn1', workTypesAndAreasOrUnits);
    console.log('calculateForEachWorkAidGrantsIn2', category);

    let aidMatrix = [];

    // Loop through each type of work and calculate the corresponding aid
    for (let i = 0; i < workTypesAndAreasOrUnits.length; i++) {
        // Calculate the total aid for each type of work
        let aidForWork = (calculateCEEGrants(workTypesAndAreasOrUnits[i].work, category, workTypesAndAreasOrUnits[i].areasOrMetrics) || 0) +
                         (calculateMaPrimeRenov(workTypesAndAreasOrUnits[i].work, category, workTypesAndAreasOrUnits[i].areasOrMetrics) || 0);

        let typeOfWork = workTypesAndAreasOrUnits[i].work;

        let costOfWork = calculateRenovationCostForWorkType(surface, floorNumber, typeOfWork, heatingSystem)

        // Push an object instead of an array for better readability
        aidMatrix.push({
            typeOfWork: typeOfWork,
            aidForWork: aidForWork,
            costOfWork: costOfWork
        });

        // console.log('aidMatrix', Aid: ${aidForWork}, Type of Work: ${typeOfWork}, COST OF WORK: ${costOfWork});
    }

    return aidMatrix;
}

/*function calculateCEEGrants(workType, fiscalCategory, areaOrUnits) {
    // Define grant amounts by fiscal category and work type
    const grants = {
        roof: {
            blue: 20,   // €/m²
            yellow: 15, // €/m²
            purple: 10, // €/m²
            pink: 5     // €/m²
        },
        windows: {
            blue: 50,   // €/unit (door or window)
            yellow: 35, // €/unit
            purple: 25, // €/unit
            pink: 10    // €/unit
        },
        walls: {
            blue: 20,   // €/m²
            yellow: 15, // €/m²
            purple: 10, // €/m²
            pink: 5     // €/m²
        },
        floors: {
            blue: 20,   // €/m²
            yellow: 15, // €/m²
            purple: 10, // €/m²
            pink: 5     // €/m²
        },
        heating: {
            blue: 4000,  // €
            yellow: 3000,// €
            purple: 2000,// €
            pink: 1000   // €
        }
    };

    // Check if the work type and fiscal category are valid
    if (!grants[workType] || !grants[workType][fiscalCategory]) {
        throw new Error("Invalid work type or fiscal category.");
    }

    // Special case for heating (fixed amount, not based on area or units)
    if (workType === 'heating') {
        return grants.heating[fiscalCategory];
    }

    // Calculation for other work types (insulation), based on area or number of units
    return grants[workType][fiscalCategory] * areaOrUnits;
}*/

function calculateCEEGrants(workType, fiscalCategory, areaOrUnits) {
    // Harmonisation des types de travaux pour éviter les erreurs
    const workTypeMap = {
        "Toiture": "toiture",
        "Isolation des fenêtres": "windows",
        "Isolation des murs par l'extérieur": "walls",
        "Isolation des murs par l'intérieur": "walls_inside",
        "Isolation du sol": "floors",
        "Chauffage": "heating"
    };

    // Convertir le type de travail en une clé standardisée
    const normalizedWorkType = workTypeMap[workType] || workType.toLowerCase();

    // Définition des subventions
    const grants = {
        toiture: { blue: 20, yellow: 15, purple: 10, pink: 5 },
        windows: { blue: 50, yellow: 35, purple: 25, pink: 10 },
        walls: { blue: 20, yellow: 15, purple: 10, pink: 5 },
        walls_inside: { blue: 20, yellow: 15, purple: 10, pink: 5 },
        floors: { blue: 20, yellow: 15, purple: 10, pink: 5 },
        heating: { blue: 4000, yellow: 3000, purple: 2000, pink: 1000 }
    };

    // Vérification des valeurs valides
    if (!grants[normalizedWorkType] || !grants[normalizedWorkType][fiscalCategory]) {
        throw new Error("Type de travaux ou catégorie fiscale invalide.");
    }

    // Cas spécial pour le chauffage (montant fixe)
    if (normalizedWorkType === "heating") {
        return grants.heating[fiscalCategory];
    }

    // Calcul des aides en fonction de la surface ou du nombre d'unités
    return grants[normalizedWorkType][fiscalCategory] * areaOrUnits;

}