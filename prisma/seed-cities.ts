import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const CITY_COORDS: Record<string, [number, number]> = {
  patna: [25.5941, 85.1376],
  delhi: [28.6139, 77.209],
  mumbai: [19.076, 72.8777],
  bengaluru: [12.9716, 77.5946],
  hyderabad: [17.385, 78.4867],
  pune: [18.5204, 73.8567],
  chennai: [13.0827, 80.2707],
  kolkata: [22.5726, 88.3639],
  ahmedabad: [23.0225, 72.5714],
  surat: [21.1702, 72.8311],
  vadodara: [22.3072, 73.1812],
  gandhinagar: [23.2156, 72.6369],
  rajkot: [22.3039, 70.8022],
  gurugram: [28.4595, 77.0266],
  noida: [28.5355, 77.391],
  "greater-noida": [28.4744, 77.504],
  ghaziabad: [28.6692, 77.4538],
  faridabad: [28.4089, 77.3178],
  jaipur: [26.9124, 75.7873],
  lucknow: [26.8467, 80.9462],
  kanpur: [26.4499, 80.3319],
  chandigarh: [30.7333, 76.7794],
  mohali: [30.7046, 76.7179],
  ludhiana: [30.901, 75.8573],
  dehradun: [30.3165, 78.0322],
  ranchi: [23.3441, 85.3096],
  indore: [22.7196, 75.8577],
  bhopal: [23.2599, 77.4126],
  nagpur: [21.1458, 79.0882],
  nashik: [19.9975, 73.7898],
  raipur: [21.2514, 81.6296],
  jamshedpur: [22.8046, 86.2029],
  kochi: [9.9312, 76.2673],
  coimbatore: [11.0168, 76.9558],
  mysuru: [12.2958, 76.6394],
  mangaluru: [12.9141, 74.856],
  thiruvananthapuram: [8.5241, 76.9366],
  visakhapatnam: [17.6868, 83.2185],
  vijayawada: [16.5062, 80.648],
  madurai: [9.9252, 78.1198],
  bhubaneswar: [20.2961, 85.8245],
  guwahati: [26.1445, 91.7362],
  gwalior: [26.2183, 78.1828],
};

async function main() {
  const cities = await prisma.city.findMany();
  for (const c of cities) {
    const [lat, lng] = CITY_COORDS[c.slug] || [20.5937, 78.9629];
    await prisma.city.update({
      where: { id: c.id },
      data: {
        demoActive: true,
        centerLat: c.centerLat ?? lat,
        centerLng: c.centerLng ?? lng,
      },
    });
  }
  console.log(`Updated demoActive=true & coordinates for all ${cities.length} existing cities.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
