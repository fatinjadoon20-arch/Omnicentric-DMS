"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getVehiclesData(monthStr: string) {
  // Fetch all vehicles
  const vehicles = await prisma.vehicle.findMany({
    orderBy: { name: "asc" }
  });

  // Fetch monthly expenses for the given month
  const monthlyExpenses = await prisma.vehicleMonthlyExpense.findMany({
    where: { month: monthStr }
  });

  return {
    vehicles,
    monthlyExpenses
  };
}

export async function saveVehicle(data: {
  id?: string;
  name: string;
  fixedExpense: number;
  yearlyToken: number;
  yearlyPasing: number;
  yearlyPermit: number;
  yearlySticker: number;
}) {
  if (data.id) {
    // Update
    await prisma.vehicle.update({
      where: { id: data.id },
      data: {
        name: data.name,
        fixedExpense: data.fixedExpense,
        yearlyToken: data.yearlyToken,
        yearlyPasing: data.yearlyPasing,
        yearlyPermit: data.yearlyPermit,
        yearlySticker: data.yearlySticker
      }
    });
  } else {
    // Create
    await prisma.vehicle.create({
      data: {
        name: data.name,
        fixedExpense: data.fixedExpense,
        yearlyToken: data.yearlyToken,
        yearlyPasing: data.yearlyPasing,
        yearlyPermit: data.yearlyPermit,
        yearlySticker: data.yearlySticker
      }
    });
  }

  revalidatePath("/vehicles");
}

export async function deleteVehicle(id: string) {
  await prisma.vehicle.delete({
    where: { id }
  });

  revalidatePath("/vehicles");
}

export async function updateMonthlyExpense(data: {
  vehicleId: string;
  month: string;
  petrolDiesel?: number;
  gas?: number;
  maintenance?: number;
  parts?: number;
  oil?: number;
  challan?: number;
  wash?: number;
}) {
  const existing = await prisma.vehicleMonthlyExpense.findUnique({
    where: {
      vehicleId_month: {
        vehicleId: data.vehicleId,
        month: data.month
      }
    }
  });

  if (existing) {
    await prisma.vehicleMonthlyExpense.update({
      where: { id: existing.id },
      data: {
        petrolDiesel: data.petrolDiesel !== undefined ? data.petrolDiesel : existing.petrolDiesel,
        gas: data.gas !== undefined ? data.gas : existing.gas,
        maintenance: data.maintenance !== undefined ? data.maintenance : existing.maintenance,
        parts: data.parts !== undefined ? data.parts : existing.parts,
        oil: data.oil !== undefined ? data.oil : existing.oil,
        challan: data.challan !== undefined ? data.challan : existing.challan,
        wash: data.wash !== undefined ? data.wash : existing.wash
      }
    });
  } else {
    await prisma.vehicleMonthlyExpense.create({
      data: {
        vehicleId: data.vehicleId,
        month: data.month,
        petrolDiesel: data.petrolDiesel || 0,
        gas: data.gas || 0,
        maintenance: data.maintenance || 0,
        parts: data.parts || 0,
        oil: data.oil || 0,
        challan: data.challan || 0,
        wash: data.wash || 0
      }
    });
  }

  revalidatePath("/vehicles");
}
