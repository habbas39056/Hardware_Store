"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { toast } from "sonner";

interface Store {
  id: string;
  name: string;
}

interface ForwardingRule {
  id: string;
  source_store_id: string;
  destination_store_id: string;
  is_active: boolean;
  created_at: string;
  source_store: { name: string };
  destination_store: { name: string };
  created_by_user: { full_name: string };
}

export default function AdminForwardingRulesPage() {
  const [rules, setRules] = useState<ForwardingRule[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [sourceStoreId, setSourceStoreId] = useState("");
  const [destinationStoreId, setDestinationStoreId] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Load stores and rules
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch stores
        const storesResponse = await fetch("/api/stores");
        if (storesResponse.ok) {
          const storesData = await storesResponse.json();
          setStores(storesData);
        } else {
          console.error("Failed to fetch stores:", storesResponse.statusText);
          toast.error("Failed to load stores");
        }

        // Fetch forwarding rules
        const rulesResponse = await fetch("/api/store-forwarding-rules");
        if (rulesResponse.ok) {
          const rulesData = await rulesResponse.json();
          setRules(rulesData);
        } else {
          console.error(
            "Failed to fetch forwarding rules:",
            rulesResponse.statusText,
          );
          toast.error("Failed to load forwarding rules");
        }
      } catch (error) {
        console.error("Error fetching data:", error);
        toast.error("Failed to load data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const response = await fetch("/api/store-forwarding-rules", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          source_store_id: sourceStoreId,
          destination_store_id: destinationStoreId,
          is_active: isActive,
        }),
      });

      if (response.ok) {
        const newRule = await response.json();
        setRules([newRule, ...rules]);
        setSourceStoreId("");
        setDestinationStoreId("");
        setIsActive(true);
        toast.success("Forwarding rule created successfully");
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to create forwarding rule");
      }
    } catch (error) {
      console.error("Error creating forwarding rule:", error);
      toast.error("Failed to create forwarding rule");
    } finally {
      setSaving(false);
    }
  };

  const toggleRuleStatus = async (id: string, currentStatus: boolean) => {
    try {
      const response = await fetch("/api/store-forwarding-rules", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id,
          is_active: !currentStatus,
        }),
      });

      if (response.ok) {
        const updatedRule = await response.json();
        setRules(
          rules.map((rule) =>
            rule.id === id
              ? { ...rule, is_active: updatedRule.is_active }
              : rule,
          ),
        );
        toast.success(
          `Rule ${updatedRule.is_active ? "enabled" : "disabled"} successfully`,
        );
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to update rule status");
      }
    } catch (error) {
      toast.error("Failed to update rule status");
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
            <p>Loading forwarding rules...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-10">
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="text-black">
            Manage Store Forwarding Rules
          </CardTitle>
          <CardDescription className="text-black">
            Create and manage rules for forwarding end-of-day sales between
            stores
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"
          >
            <div className="space-y-2">
              <Label htmlFor="source_store" className="text-black">
                Source Store
              </Label>
              <Select value={sourceStoreId} onValueChange={setSourceStoreId}>
                <SelectTrigger className="bg-white border-gray-300 text-black">
                  <SelectValue
                    placeholder="Select source store"
                    className="text-black"
                  />
                </SelectTrigger>
                <SelectContent className="bg-white border-gray-300">
                  {stores.map((store) => (
                    <SelectItem
                      key={store.id}
                      value={store.id}
                      className="text-black"
                    >
                      {store.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="destination_store" className="text-black">
                Destination Store
              </Label>
              <Select
                value={destinationStoreId}
                onValueChange={setDestinationStoreId}
              >
                <SelectTrigger className="bg-white border-gray-300 text-black">
                  <SelectValue
                    placeholder="Select destination store"
                    className="text-black"
                  />
                </SelectTrigger>
                <SelectContent className="bg-white border-gray-300">
                  {stores.map((store) => (
                    <SelectItem
                      key={store.id}
                      value={store.id}
                      className="text-black"
                    >
                      {store.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-black">Status</Label>
              <Select
                value={isActive ? "active" : "inactive"}
                onValueChange={(value) => setIsActive(value === "active")}
              >
                <SelectTrigger className="bg-white border-gray-300 text-black">
                  <SelectValue
                    placeholder="Select status"
                    className="text-black"
                  />
                </SelectTrigger>
                <SelectContent className="bg-white border-gray-300">
                  <SelectItem value="active" className="text-black">
                    Active
                  </SelectItem>
                  <SelectItem value="inactive" className="text-black">
                    Inactive
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button
                type="submit"
                disabled={saving || !sourceStoreId || !destinationStoreId}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {saving ? "Creating..." : "Create Rule"}
              </Button>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 text-black">Source Store</th>
                  <th className="text-left py-2 text-black">
                    Destination Store
                  </th>
                  <th className="text-left py-2 text-black">Created By</th>
                  <th className="text-left py-2 text-black">Status</th>
                  <th className="text-left py-2 text-black">Created At</th>
                  <th className="text-left py-2 text-black">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rules.length > 0 ? (
                  rules.map((rule) => (
                    <tr key={rule.id} className="border-b">
                      <td className="py-2 text-black">
                        {rule.source_store?.name || "N/A"}
                      </td>
                      <td className="py-2 text-black">
                        {rule.destination_store?.name || "N/A"}
                      </td>
                      <td className="py-2 text-black">
                        {rule.created_by_user?.full_name || "N/A"}
                      </td>
                      <td className="py-2">
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            rule.is_active
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {rule.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-2 text-black">
                        {format(
                          new Date(rule.created_at),
                          "MMM dd, yyyy HH:mm",
                        )}
                      </td>
                      <td className="py-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            toggleRuleStatus(rule.id, rule.is_active)
                          }
                          className=""
                        >
                          {rule.is_active ? "Disable" : "Enable"}
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-4 text-black">
                      No forwarding rules found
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
