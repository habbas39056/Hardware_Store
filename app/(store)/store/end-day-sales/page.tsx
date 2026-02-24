'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface EndDaySale {
  id: string;
  store_id: string;
  user_id: string;
  date_submitted: string;
  total_sales_amount: number;
  total_transactions: number;
  cash_sales_amount: number;
  credit_sales_amount: number;
  bank_sales_amount: number;
  sales_breakdown: any;
  notes: string;
  status: string;
  forwarded_to_store_id: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  store: { name: string };
  user: { full_name: string };
  forwarded_to_store: { name: string } | null;
  reviewed_by_user: { full_name: string } | null;
}

export default function StoreEndDaySalesPage() {
  const [sales, setSales] = useState<EndDaySale[]>([]);
  const [hasForwardingRules, setHasForwardingRules] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Form state
  const [dateSubmitted, setDateSubmitted] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [totalSalesAmount, setTotalSalesAmount] = useState('');
  const [totalTransactions, setTotalTransactions] = useState('');
  const [cashSalesAmount, setCashSalesAmount] = useState('');
  const [creditSalesAmount, setCreditSalesAmount] = useState('');
  const [bankSalesAmount, setBankSalesAmount] = useState('');
  const [notes, setNotes] = useState('');

  // Load sales and check forwarding rules
  useEffect(() => {
    const fetchSalesAndRules = async () => {
      try {
        const response = await fetch('/api/end-day-sales');
        if (response.ok) {
          const data = await response.json();
          setSales(data);
          
          // Check forwarding rules for each sale
          const rulesCheck: Record<string, boolean> = {};
          for (const sale of data) {
            if (sale.status === 'draft' || sale.status === 'received') {
              // Check if this store has forwarding rules
              const ruleResponse = await fetch('/api/store-forwarding-rules');
              if (ruleResponse.ok) {
                const rules: any[] = await ruleResponse.json(); // Add type annotation
                const hasRule = rules.some((rule: any) => 
                  rule.source_store_id === sale.store_id && rule.is_active
                );
                rulesCheck[sale.id] = hasRule;
              } else {
                rulesCheck[sale.id] = false;
              }
            }
          }
          setHasForwardingRules(rulesCheck);
        } else {
          toast.error('Failed to load end day sales');
        }
      } catch (error) {
        console.error('Error fetching sales:', error);
        toast.error('Failed to load end day sales');
      } finally {
        setLoading(false);
      }
    };

    fetchSalesAndRules();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    // Validate required fields
    if (!dateSubmitted) {
      toast.error('Date submitted is required');
      setSaving(false);
      return;
    }

    try {
      // Calculate total sales amount as sum of cash, credit, and bank sales
      const cashAmount = parseFloat(cashSalesAmount) || 0;
      const creditAmount = parseFloat(creditSalesAmount) || 0;
      const bankAmount = parseFloat(bankSalesAmount) || 0;
      const totalAmount = cashAmount + creditAmount + bankAmount;

      const response = await fetch('/api/end-day-sales', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          date_submitted: dateSubmitted,
          total_sales_amount: totalAmount,
          total_transactions: parseInt(totalTransactions) || 0,
          cash_sales_amount: cashAmount,
          credit_sales_amount: creditAmount,
          bank_sales_amount: bankAmount,
          notes: notes || '',
        }),
      });

      if (response.ok) {
        const newSale = await response.json();
        setSales([newSale, ...sales]);
        // Reset form
        setTotalSalesAmount('');
        setTotalTransactions('');
        setCashSalesAmount('');
        setCreditSalesAmount('');
        setBankSalesAmount('');
        setNotes('');
        toast.success('End day sale logged successfully');
      } else {
        const error = await response.json();
        console.error('API Error:', error);
        toast.error(error.error || error.details?.[0] || 'Failed to log end day sale');
      }
    } catch (error) {
      console.error('Error logging end day sale:', error);
      toast.error('Failed to log end day sale');
    } finally {
      setSaving(false);
    }
  };

  const handleForward = async (id: string) => {
    try {
      const response = await fetch(`/api/end-day-sales`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id,
          action: 'forward'
        }),
      });

      if (response.ok) {
        const updatedSale = await response.json();
        setSales(sales.map(sale => 
          sale.id === id ? updatedSale : sale
        ));
        toast.success('Sale forwarded successfully');
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to forward sale');
      }
    } catch (error) {
      console.error('Error forwarding sale:', error);
      toast.error('Failed to forward sale');
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto py-10">
        <Card>
          <CardHeader>
            <CardTitle>Loading...</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Loading end day sales...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-10">
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="text-black">Log End Day Sales</CardTitle>
          <CardDescription className="text-black">Enter your daily sales summary to be forwarded according to rules</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="space-y-2">
              <Label htmlFor="date_submitted" className="text-black">Date Submitted</Label>
              <Input
                id="date_submitted"
                type="date"
                value={dateSubmitted}
                onChange={(e) => setDateSubmitted(e.target.value)}
                required
                className="bg-white text-black border-gray-300"
              />
            </div>
            
            <div className="space-y-2">
              <Label className="text-black">Total Sales Amount (Calculated)</Label>
              <div className="bg-gray-100 text-black border border-gray-300 rounded-md px-3 py-2">
                {(
                  (parseFloat(cashSalesAmount) || 0) +
                  (parseFloat(creditSalesAmount) || 0) +
                  (parseFloat(bankSalesAmount) || 0)
                ).toFixed(2)}
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="total_transactions" className="text-black">Total Transactions</Label>
              <Input
                id="total_transactions"
                type="number"
                value={totalTransactions}
                onChange={(e) => setTotalTransactions(e.target.value)}
                placeholder="0"
                className="bg-white text-black border-gray-300"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="cash_sales_amount" className="text-black">Cash Sales Amount</Label>
              <Input
                id="cash_sales_amount"
                type="number"
                step="0.01"
                value={cashSalesAmount}
                onChange={(e) => setCashSalesAmount(e.target.value)}
                placeholder="0.00"
                className="bg-white text-black border-gray-300"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="credit_sales_amount" className="text-black">Credit Sales Amount</Label>
              <Input
                id="credit_sales_amount"
                type="number"
                step="0.01"
                value={creditSalesAmount}
                onChange={(e) => setCreditSalesAmount(e.target.value)}
                placeholder="0.00"
                className="bg-white text-black border-gray-300"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="bank_sales_amount" className="text-black">Bank Sales Amount</Label>
              <Input
                id="bank_sales_amount"
                type="number"
                step="0.01"
                value={bankSalesAmount}
                onChange={(e) => setBankSalesAmount(e.target.value)}
                placeholder="0.00"
                className="bg-white text-black border-gray-300"
              />
            </div>
            
            <div className="md:col-span-2 space-y-2">
              <Label htmlFor="notes" className="text-black">Notes</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional notes about today's sales..."
                className="bg-white text-black border-gray-300"
              />
            </div>
            
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
                {saving ? 'Logging...' : 'Log End Day Sale'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-black">Your End Day Sales</CardTitle>
          <CardDescription className="text-black">View and manage your logged end day sales</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 text-black">Date</th>
                  <th className="text-left py-2 text-black">Source Store</th>
                  <th className="text-left py-2 text-black">Total Sales</th>
                  <th className="text-left py-2 text-black">Transactions</th>
                  <th className="text-left py-2 text-black">Status</th>
                  <th className="text-left py-2 text-black">Submitted At</th>
                  <th className="text-left py-2 text-black">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sales.length > 0 ? (
                  sales.map(sale => (
                    <tr key={sale.id} className="border-b">
                      <td className="py-2 text-black">{format(new Date(sale.date_submitted), 'MMM dd, yyyy')}</td>
                      <td className="py-2 text-black">{sale.store?.name || 'Unknown Store'}</td>
                      <td className="py-2 text-black">Rs. {parseFloat(sale.total_sales_amount.toString()).toFixed(2)}</td>
                      <td className="py-2 text-black">{sale.total_transactions}</td>
                      <td className="py-2">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          sale.status === 'draft' ? 'bg-yellow-100 text-yellow-800' :
                          sale.status === 'forwarded' ? 'bg-blue-100 text-blue-800' :
                          sale.status === 'received' ? 'bg-green-100 text-green-800' :
                          sale.status === 'reviewed' ? 'bg-purple-100 text-purple-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {sale.status.charAt(0).toUpperCase() + sale.status.slice(1)}
                        </span>
                      </td>
                      <td className="py-2 text-black">{format(new Date(sale.submitted_at), 'MMM dd, yyyy HH:mm')}</td>
                      <td className="py-2">
                        {sale.status === 'draft' && (
                          hasForwardingRules[sale.id] ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleForward(sale.id)}
                              className="text-black border-gray-300 bg-gray-100" /* Removed hover effect */
                            >
                              Forward
                            </Button>
                          ) : (
                            <span className="text-sm text-gray-500 italic">No forwarding rules</span>
                          )
                        )}
                        {sale.status === 'forwarded' && sale.forwarded_to_store && (
                          <span className="text-sm text-black">
                            Forwarded to: {sale.forwarded_to_store.name}
                          </span>
                        )}
                        {sale.status === 'received' && (
                          hasForwardingRules[sale.id] ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleForward(sale.id)}
                              className="text-black border-gray-300 bg-gray-100" /* Removed hover effect */
                            >
                              Forward
                            </Button>
                          ) : (
                            <span className="text-sm text-gray-500 italic">No further forwarding</span>
                          )
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center py-4 text-black">
                      No end day sales found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}