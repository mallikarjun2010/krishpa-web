import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/Layout";

const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || "krishpa2024";

export default function AdminPage() {
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      setAuthenticated(true);
    } else {
      toast({ title: "Incorrect password", variant: "destructive" });
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !price || !description || !imageFile) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }

    setLoading(true);
    const fileExt = imageFile.name.split(".").pop();
    const fileName = `${Date.now()}.${fileExt}`;

    const { error: storageError } = await supabase.storage
      .from("product-images")
      .upload(fileName, imageFile);

    if (storageError) {
      console.error(storageError);
      setLoading(false);
      toast({ title: "Image upload failed", description: storageError.message, variant: "destructive" });
      return;
    }

    const { data: { publicUrl } } = supabase.storage
      .from("product-images")
      .getPublicUrl(fileName);

    const { error } = await supabase.from("products").insert([
      { name, price: Number(price), description, image_url: publicUrl },
    ]);

    setLoading(false);
    if (error) {
      console.error(error);
      toast({ title: "Failed to save product", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Product saved successfully!" });
      setName("");
      setPrice("");
      setDescription("");
      setImageFile(null);
    }
  }

  if (!authenticated) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-16 flex justify-center">
          <div className="bg-white rounded-lg shadow-sm p-8 w-full max-w-sm space-y-4">
            <h1 className="font-playfair text-2xl font-bold text-primary text-center">Admin Login</h1>
            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                type="password"
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Button type="submit" className="w-full bg-primary hover:bg-primary/90">
                Login
              </Button>
            </form>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-xl mx-auto bg-white rounded-lg shadow-sm p-8">
          <h1 className="font-playfair text-2xl font-bold text-primary mb-6">Add Product</h1>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Product Name</label>
              <Input placeholder="e.g. Mango Pickle" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Price (₹)</label>
              <Input placeholder="e.g. 299" value={price} onChange={(e) => setPrice(e.target.value)} type="number" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <Textarea
                placeholder="Describe the product..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Product Image</label>
              <Input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] || null)} required />
            </div>
            <Button type="submit" className="w-full bg-primary hover:bg-primary/90" disabled={loading}>
              {loading ? "Saving..." : "Save Product"}
            </Button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
