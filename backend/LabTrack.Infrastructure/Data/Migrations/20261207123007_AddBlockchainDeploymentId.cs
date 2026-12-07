using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LabTrack.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddBlockchainDeploymentId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Samples_BlockchainDeploymentIdentity",
                table: "Samples");

            migrationBuilder.AddColumn<string>(
                name: "BlockchainDeploymentId",
                table: "Samples",
                type: "character varying(66)",
                maxLength: 66,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Samples_BlockchainDeploymentIdentity",
                table: "Samples",
                columns: new[] { "BlockchainDeploymentId", "BlockchainSampleId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Samples_BlockchainDeploymentIdentity",
                table: "Samples");

            migrationBuilder.DropColumn(
                name: "BlockchainDeploymentId",
                table: "Samples");

            migrationBuilder.CreateIndex(
                name: "IX_Samples_BlockchainDeploymentIdentity",
                table: "Samples",
                columns: new[] { "BlockchainChainId", "BlockchainContractAddress", "BlockchainSampleId" },
                unique: true);
        }
    }
}
