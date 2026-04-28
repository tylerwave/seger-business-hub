import { useState } from "react";
import { useListContacts } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Phone, Mail, Building, MapPin, UserPlus } from "lucide-react";

export default function Contacts() {
  const [search, setSearch] = useState("");
  const { data: contacts, isLoading } = useListContacts({ search });

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Contacts</h2>
          <p className="text-muted-foreground mt-1">Directory of clients and partners</p>
        </div>
        
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search contacts..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button>
            <UserPlus className="w-4 h-4 mr-2" />
            Add
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : contacts?.length === 0 ? (
        <div className="py-24 text-center border rounded-2xl bg-card">
          <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-20" />
          <h3 className="text-lg font-medium text-foreground">No contacts found</h3>
          <p className="text-muted-foreground mt-1">Try adjusting your search or add a new contact.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contacts?.map((contact) => (
            <Card key={contact.id} className="hover:border-primary/50 transition-colors">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-lg shrink-0">
                    {contact.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-lg truncate">{contact.name}</h3>
                    {contact.company && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                        <Building className="w-3.5 h-3.5" />
                        <span className="truncate">{contact.company}</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="mt-6 space-y-2.5">
                  {contact.phone && (
                    <a href={`tel:${contact.phone}`} className="flex items-center gap-2.5 text-sm text-foreground/80 hover:text-primary transition-colors group">
                      <div className="p-1.5 bg-muted rounded-md group-hover:bg-primary/10 transition-colors">
                        <Phone className="w-3.5 h-3.5" />
                      </div>
                      {contact.phone}
                    </a>
                  )}
                  {contact.email && (
                    <a href={`mailto:${contact.email}`} className="flex items-center gap-2.5 text-sm text-foreground/80 hover:text-primary transition-colors group">
                      <div className="p-1.5 bg-muted rounded-md group-hover:bg-primary/10 transition-colors">
                        <Mail className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">{contact.email}</span>
                    </a>
                  )}
                  {contact.address && (
                    <div className="flex items-center gap-2.5 text-sm text-foreground/80">
                      <div className="p-1.5 bg-muted rounded-md">
                        <MapPin className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">{contact.address}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Users({ className }: { className?: string }) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
}
