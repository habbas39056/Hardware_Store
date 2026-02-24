'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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

export default function ReceivingStoreViewPage() {
  const [receivedSales, setReceivedSales] = useState<EndDaySale[]>([]);
  const [loading, setLoading] = useState(true);

  // Load received sales
  useEffect(() => {
    const fetchReceivedSales = async () => {
      try {
        const response = await fetch('/api/end-day-sales');
        if (response.ok) {
          const data = await response.json();
          // Filter to show only sales forwarded to this store
          const filteredSales = data.filter((sale: EndDaySale) => 
            sale.status === 'forwarded' || sale.status === 'received'
          );
          setReceivedSales(filteredSales);
        } else {
          toast.error('Failed to load received sales');
        }
      } catch (error) {
        console.error('Error fetching received sales:', error);
        toast.error('Failed to load received sales');
      } finally {
        setLoading(false);
      }
    };

    fetchReceivedSales();
  }, []);

  const handleReceive = async (id: string) => {
    try {
      const response = await fetch('/api/end-day-sales', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id,
          action: 'receive'
        }),
      });

      if (response.ok) {
        const updatedSale = await response.json();
        setReceivedSales(receivedSales.map(sale => 
          sale.id === id ? updatedSale : sale
        ));
        toast.success('Sale marked as received successfully');
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to mark sale as received');
      }
    } catch (error) {
      toast.error('Failed to mark sale as received');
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
            <p>Loading received sales...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-black">Received End Day Sales</CardTitle>
          <CardDescription className="text-black">Sales forwarded from other stores for your review</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 text-black">Date</th>
                  <th className="text-left py-2 text-black">From Store</th>
                  <th className="text-left py-2 text-black">Total Sales</th>
                  <th className="text-left py-2 text-black">Transactions</th>
                  <th className="text-left py-2 text-black">Status</th>
                  <th className="text-left py-2 text-black">Submitted At</th>
                  <th className="text-left py-2 text-black">Actions</th>
                </tr>
              </thead>
              <tbody>
                {receivedSales.length > 0 ? (
                  receivedSales.map(sale => (
                    <tr key={sale.id} className="border-b">
                      <td className="py-2 text-black">{format(new Date(sale.date_submitted), 'MMM dd, yyyy')}</td>
                      <td className="py-2 text-black">{sale.store?.name}</td>
                      <td className="py-2 text-black">Rs. {parseFloat(sale.total_sales_amount.toString()).toFixed(2)}</td>
                      <td className="py-2 text-black">{sale.total_transactions}</td>
                      <td className="py-2">
                        <Badge variant={
                          sale.status === 'forwarded' ? 'secondary' :
                          sale.status === 'received' ? 'default' :
                          sale.status === 'reviewed' ? 'destructive' : 'outline'
                        } className="text-black">
                          {sale.status.charAt(0).toUpperCase() + sale.status.slice(1)}
                        </Badge>
                      </td>
                      <td className="py-2 text-black">{format(new Date(sale.submitted_at), 'MMM dd, yyyy HH:mm')}</td>
                      <td className="py-2">
                        {sale.status === 'forwarded' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleReceive(sale.id)}
                            className="text-black border-gray-300 hover:bg-gray-100"
                          >
                            Mark as Received
                          </Button>
                        )}
                        {sale.status === 'received' && (
                          <span className="text-sm text-black">Received</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center py-4 text-black">
                      No received sales found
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