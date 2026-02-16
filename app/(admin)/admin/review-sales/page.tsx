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

export default function AdminReviewPage() {
  const [allSales, setAllSales] = useState<EndDaySale[]>([]);
  const [loading, setLoading] = useState(true);

  // Load all sales that are meant for admin
  useEffect(() => {
    const fetchAllSales = async () => {
      try {
        const response = await fetch('/api/admin/end-day-sales');
        if (response.ok) {
          const data = await response.json();
          setAllSales(data);
        } else {
          toast.error('Failed to load sales');
        }
      } catch (error) {
        console.error('Error fetching sales:', error);
        toast.error('Failed to load sales');
      } finally {
        setLoading(false);
      }
    };

    fetchAllSales();
  }, []);

  const handleReview = async (id: string) => {
    try {
      const response = await fetch('/api/end-day-sales', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id,
          action: 'review'
        }),
      });

      if (response.ok) {
        const updatedSale = await response.json();
        setAllSales(allSales.map(sale => 
          sale.id === id ? updatedSale : sale
        ));
        toast.success('Sale marked as reviewed successfully');
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to mark sale as reviewed');
      }
    } catch (error) {
      toast.error('Failed to mark sale as reviewed');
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
            <p>Loading sales...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-black">Admin Review of End Day Sales</CardTitle>
          <CardDescription className="text-black">Review all forwarded sales across all stores</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 text-black">Date</th>
                  <th className="text-left py-2 text-black">Origin Store</th>
                  <th className="text-left py-2 text-black">Current Location</th>
                  <th className="text-left py-2 text-black">Final Destination</th>
                  <th className="text-left py-2 text-black">Total Sales</th>
                  <th className="text-left py-2 text-black">Status</th>
                  <th className="text-left py-2 text-black">Submitted At</th>
                  <th className="text-left py-2 text-black">Reviewed At</th>
                  <th className="text-left py-2 text-black">Actions</th>
                </tr>
              </thead>
              <tbody>
                {allSales.length > 0 ? (
                  allSales.map(sale => (
                    <tr key={sale.id} className="border-b">
                      <td className="py-2 text-black">{format(new Date(sale.date_submitted), 'MMM dd, yyyy')}</td>
                      <td className="py-2 text-black">{sale.store?.name || 'Unknown Store'}</td>
                      <td className="py-2 text-black">
                        {sale.forwarded_to_store?.name || 'Admin (Direct)'}
                      </td>
                      <td className="py-2 text-black">
                        {sale.status === 'reviewed' ? 'Admin (Reviewed)' : 'Admin (Pending)'}
                      </td>
                      <td className="py-2 text-black">Rs. {parseFloat(sale.total_sales_amount.toString()).toFixed(2)}</td>
                      <td className="py-2">
                        <Badge variant={
                          sale.status === 'draft' ? 'secondary' :
                          sale.status === 'forwarded' ? 'default' :
                          sale.status === 'received' ? 'outline' :
                          sale.status === 'reviewed' ? 'destructive' : 'outline'
                        } className="text-black">
                          {sale.status.charAt(0).toUpperCase() + sale.status.slice(1)}
                        </Badge>
                      </td>
                      <td className="py-2 text-black">{format(new Date(sale.submitted_at), 'MMM dd, yyyy HH:mm')}</td>
                      <td className="py-2 text-black">
                        {sale.reviewed_at ? format(new Date(sale.reviewed_at), 'MMM dd, yyyy HH:mm') : '-'}
                      </td>
                      <td className="py-2">
                        {sale.status !== 'reviewed' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleReview(sale.id)}
                            className="text-black border-gray-300 bg-gray-100" /* Removed hover effect */
                          >
                            Mark as Reviewed
                          </Button>
                        )}
                        {sale.status === 'reviewed' && (
                          <span className="text-sm text-black">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="text-center py-4 text-black">
                      No sales found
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