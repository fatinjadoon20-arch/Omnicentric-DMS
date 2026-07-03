export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import DailySheetClient from "./DailySheetClient";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function BookerProfilePage({ params }: { params: Promise<{ companyId: string, bookerId: string }> }) {
  const resolvedParams = await params;
  const booker = await prisma.orderBooker.findUnique({
    where: { id: resolvedParams.bookerId },
    include: {
      dailySheets: {
        include: { 
          transactions: { include: { bankAccount: true } },
          cashBreakdown: true 
        },
        orderBy: { date: "desc" }
      }
    }
  });

  if (!booker || booker.companyId !== resolvedParams.companyId) {
    notFound();
  }

  // Get specific bank accounts for this division
  const bankAccounts = await prisma.bankAccount.findMany({
    where: { companyId: resolvedParams.companyId, isAssetFinancing: false }
  });

  // Calculate Total Sales & Deposits
  const totalGrossCollection = booker.dailySheets.reduce((acc, sheet) => acc + sheet.totalCash, 0);

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/companies/${resolvedParams.companyId}`} className="text-gray-500 hover:text-black mb-2 inline-block">&larr; Back to Division Dashboard</Link>
        <h1 className="text-3xl font-bold">{booker.name} (Van / Booker)</h1>
        <p className="text-gray-600 font-mono text-sm">ID: {booker.id}</p>
      </div>

      {/* Financial Metrics Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <h2 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-1">Cash on Hand</h2>
          <p className="text-3xl font-bold">{booker.cashOnHand.toFixed(2)} RS</p>
        </div>
        <div className="card">
          <h2 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-1">Credit Limit</h2>
          <p className="text-3xl font-bold">{booker.creditLimit.toFixed(2)} RS</p>
        </div>
        <div className="card">
          <h2 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-1">Credit Balance</h2>
          <p className="text-3xl font-bold text-orange-600">{booker.creditBalance.toFixed(2)} RS</p>
        </div>
        <div className="card border-black border-2 shadow-md bg-black text-white">
          <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-1">Total Gross Cash</h2>
          <p className="text-3xl font-bold text-green-400">{totalGrossCollection.toFixed(2)} RS</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        <div className="xl:col-span-1">
          <DailySheetClient bookerId={booker.id} bankAccounts={bankAccounts} />
        </div>
        
        <div className="xl:col-span-2 space-y-4">
          <h2 className="text-xl font-bold">Daily Cash Settlement Ledger</h2>
          <div className="card !p-0 overflow-hidden border-2 border-gray-200">
            <div className="overflow-x-auto">
              <table className="table-container text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th>Sheet Date</th>
                    <th>Gross Collection</th>
                    <th>Physical Cash</th>
                    <th>Bank Deposits (Splits)</th>
                  </tr>
                </thead>
                <tbody>
                  {booker.dailySheets.map((sheet) => (
                    <tr key={sheet.id}>
                      <td className="whitespace-nowrap font-medium text-gray-700">
                        {new Date(sheet.date).toISOString().split('T')[0]}
                      </td>
                      <td className="font-bold text-lg">{sheet.totalCash.toFixed(2)}</td>
                      <td className="font-bold text-green-700 align-top">
                        <div>{sheet.cashDeposit.toFixed(2)} RS</div>
                        {sheet.cashBreakdown && (
                          <div className="mt-2 text-xs font-normal text-gray-600 bg-green-50 p-2 rounded border border-green-200">
                            <div className="font-bold mb-1 border-b border-green-200 pb-1 text-green-800">Notes Breakdown</div>
                            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] font-mono text-green-900">
                              {sheet.cashBreakdown.note5000 > 0 && <div>5000x: {sheet.cashBreakdown.note5000}</div>}
                              {sheet.cashBreakdown.note1000 > 0 && <div>1000x: {sheet.cashBreakdown.note1000}</div>}
                              {sheet.cashBreakdown.note500 > 0 && <div>500x: {sheet.cashBreakdown.note500}</div>}
                              {sheet.cashBreakdown.note100 > 0 && <div>100x: {sheet.cashBreakdown.note100}</div>}
                              {sheet.cashBreakdown.note50 > 0 && <div>50x: {sheet.cashBreakdown.note50}</div>}
                              {sheet.cashBreakdown.note20 > 0 && <div>20x: {sheet.cashBreakdown.note20}</div>}
                              {sheet.cashBreakdown.note10 > 0 && <div>10x: {sheet.cashBreakdown.note10}</div>}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="text-gray-600 space-y-1">
                        {sheet.transactions.length > 0 ? (
                          sheet.transactions.map(d => (
                            <div key={d.id} className="text-xs bg-white border border-gray-200 px-2 py-1 rounded inline-block mr-2">
                              <span className="font-bold">{d.bankAccount.name}:</span> {d.amount} RS
                            </div>
                          ))
                        ) : (
                          <span className="text-gray-400 italic">No Deposits</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {booker.dailySheets.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-gray-500 py-8 italic">No daily sheets recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
